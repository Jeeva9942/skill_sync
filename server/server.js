
require('dotenv').config({ path: '../.env' });
const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const { createClient } = require('@supabase/supabase-js');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Check environment variables
const MONGODB_URI = process.env.MONGODB_URI;
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!MONGODB_URI) {
    console.warn('CRITICAL WARNING: MONGODB_URI is not defined in .env. Sync will fail.');
}

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    console.warn('CRITICAL WARNING: VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing. Sync will fail.');
}

// Initialize Supabase Client
let supabase;
if (SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY) {
    try {
        supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    } catch (err) {
        console.error('Failed to initialize Supabase client:', err.message);
    }
}

// Connect to MongoDB
if (MONGODB_URI) {
    mongoose.connect(MONGODB_URI)
        .then(() => console.log('Connected to MongoDB'))
        .catch(err => console.error('MongoDB connection error:', err));
}

// Mongoose Schemas (Flexible schema for sync)
// Mongoose Schemas (Flexible schema for sync)
const ProjectSchema = new mongoose.Schema({
    _id: String // Required to store Supabase UUIDs as document IDs
}, { strict: false });
const Project = mongoose.model('Project', ProjectSchema, 'projects');

const MessageSchema = new mongoose.Schema({
    sender_id: String,
    receiver_id: String,
    content: String,
    created_at: Date,
    is_read: Boolean,
    _id: String // Supabase UUID
}, { strict: false });
const Message = mongoose.model('Message', MessageSchema, 'messages');

// Routes
app.get('/', (req, res) => {
    res.send('Skill Sync MongoDB Sync Server Running');
});

app.post('/sync-mongodb', async (req, res) => {
    try {
        const { action, data } = req.body;
        console.log(`Received sync request: ${action}`, data);

        if (!supabase) throw new Error('Supabase client not initialized. Check server logs and .env');
        if (mongoose.connection.readyState !== 1) throw new Error('MongoDB not connected. Check MONGODB_URI in .env');

        let result;

        switch (action) {
            case 'sync-projects':
                result = await syncAllProjects();
                break;
            case 'sync-project':
                if (!data?.project_id) throw new Error('project_id is required');
                result = await syncSingleProject(data.project_id);
                break;
            case 'sync-bid':
                if (!data?.project_id) throw new Error('project_id is required');
                result = await syncSingleProject(data.project_id); // Re-syncing project syncs its bids too
                break;
            default:
                throw new Error(`Unknown action: ${action}`);
        }

        res.json({ success: true, result });
    } catch (error) {
        console.error('Sync error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/delete-chat', async (req, res) => {
    try {
        const { userId, partnerId } = req.body;
        if (!userId || !partnerId) throw new Error('Missing userId or partnerId');

        // Delete from Supabase (Admin bypass)
        if (supabase) {
            const { error: supabaseError } = await supabase
                .from('messages')
                .delete()
                .or(`and(sender_id.eq.${userId},receiver_id.eq.${partnerId}),and(sender_id.eq.${partnerId},receiver_id.eq.${userId})`);

            if (supabaseError) throw new Error(`Supabase Error: ${supabaseError.message}`);
            console.log(`Deleted messages between ${userId} and ${partnerId} from Supabase`);
        }

        // Delete from MongoDB
        const result = await Message.deleteMany({
            $or: [
                { sender_id: userId, receiver_id: partnerId },
                { sender_id: partnerId, receiver_id: userId }
            ]
        });

        console.log(`Deleted messages between ${userId} and ${partnerId} from MongoDB`);
        res.json({ success: true, result });
    } catch (error) {
        console.error('Delete chat error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/sync-messages', async (req, res) => {
    try {
        const { data: messages, error } = await supabase
            .from('messages')
            .select('*');

        if (error) throw error;

        for (const msg of messages) {
            await Message.updateOne(
                { _id: msg.id },
                { $set: { ...msg, _id: msg.id } },
                { upsert: true }
            );
        }
        res.json({ success: true, count: messages.length });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// Helper Functions
async function syncAllProjects() {
    console.log('Starting full projects sync...');

    // Fetch all projects from Supabase
    const { data: projects, error: projectsError } = await supabase
        .from('projects')
        .select(`
        *,
        client:profiles!projects_client_id_fkey(id, full_name, email, avatar_url),
        freelancer:profiles!projects_freelancer_id_fkey(id, full_name, email, avatar_url)
        `);

    if (projectsError) throw new Error(`Supabase Error: ${projectsError.message}`);

    const results = [];

    for (const project of projects) {
        try {
            const projectDoc = await buildProjectDocument(project);

            // Upsert into MongoDB
            const updateResult = await Project.updateOne(
                { _id: project.id }, // Assuming project.id is a UUID string, using it as _id for consistency or use a custom field
                { $set: projectDoc },
                { upsert: true }
            );

            results.push({ id: project.id, success: true, result: updateResult });
        } catch (err) {
            console.error(`Failed to sync project ${project.id}:`, err);
            results.push({ id: project.id, success: false, error: err.message });
        }
    }

    return {
        synced: results.filter(r => r.success).length,
        failed: results.filter(r => !r.success).length,
        details: results
    };
}

async function syncSingleProject(projectId) {
    console.log(`Syncing project: ${projectId}`);

    const { data: project, error: projectError } = await supabase
        .from('projects')
        .select(`
            *,
            client:profiles!projects_client_id_fkey(id, full_name, email, avatar_url),
            freelancer:profiles!projects_freelancer_id_fkey(id, full_name, email, avatar_url)
        `)
        .eq('id', projectId)
        .single();

    if (projectError) throw new Error(`Supabase Error (Project): ${projectError.message}`);

    const projectDoc = await buildProjectDocument(project);

    const updateResult = await Project.updateOne(
        { _id: project.id },
        { $set: projectDoc },
        { upsert: true }
    );

    console.log(`Synced project ${projectId} successfully`);
    return updateResult;
}

async function buildProjectDocument(project) {
    // Fetch bids for the project
    const { data: bids, error: bidsError } = await supabase
        .from('bids')
        .select(`
            *,
            freelancer:profiles!bids_freelancer_id_fkey(id, full_name, email, avatar_url, skills, hourly_rate)
        `)
        .eq('project_id', project.id);

    if (bidsError) throw new Error(`Supabase Error (Bids): ${bidsError.message}`);

    return {
        ...project,
        _id: project.id, // Explicitly set _id to Supabase UUID
        bids: bids || [],
        synced_at: new Date()
    };
}

// Start Server
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`Make sure you have MONGODB_URI and SUPABASE_SERVICE_ROLE_KEY in your .env file`);
});
