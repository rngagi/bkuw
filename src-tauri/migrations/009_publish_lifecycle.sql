ALTER TABLE publish_deployments ADD COLUMN lifecycle_status TEXT NOT NULL DEFAULT 'active'
    CHECK (lifecycle_status IN ('active', 'suspending', 'suspended', 'resuming', 'deleting'));
