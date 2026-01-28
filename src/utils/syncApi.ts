
import { toast } from "@/hooks/use-toast";

const SYNC_API_URL = "http://localhost:5000/sync-mongodb";

interface SyncOptions {
    action: 'sync-projects' | 'sync-project' | 'sync-bid';
    data?: any;
}

export const invokeSync = async ({ action, data }: SyncOptions) => {
    try {
        const response = await fetch(SYNC_API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ action, data }),
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || `Server error: ${response.statusText}`);
        }

        return await response.json();
    } catch (error: any) {
        console.error("Sync API Error:", error);
        // Optional: Toast here or let caller handle it. 
        // Letting caller handle gives more control, but we can log it here.
        throw error;
    }
};
