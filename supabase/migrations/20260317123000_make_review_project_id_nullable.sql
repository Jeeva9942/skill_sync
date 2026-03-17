-- Make project_id nullable in reviews table to allow profile-level reviews
ALTER TABLE public.reviews ALTER COLUMN project_id DROP NOT NULL;
