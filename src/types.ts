export type FileFormat = 'PDF' | 'DOCX' | 'XLSX' | 'JPG' | 'OTHER';

export type NavSection = 'dashboard' | 'buckets' | 'files' | 'search';

export type PortalRole = 'admin' | 'mahasiswa';

export interface PortalSession {
  role: PortalRole;
  email: string;
  displayName: string;
  bearerToken: string | null;
}

export interface Bucket {
  id: string;
  name: string;
  description: string;
  region: string;
  access: 'Publik' | 'Institusi';
  createdAt: string;
}

export interface Folder {
  id: string;
  bucketId: string;
  parentId: string | null;
  name: string;
  createdAt: string;
}

export interface StoredFile {
  id: string;
  bucketId: string;
  folderId: string | null;
  name: string;
  format: FileFormat;
  mimeType: string;
  size: number;
  uploadedAt: string;
  uploadedBy: string;
  diskName: string;
}

export interface ActivityItem {
  id: string;
  action: 'upload' | 'create_bucket' | 'delete_bucket' | 'create_folder' | 'delete_file';
  title: string;
  detail: string;
  timestamp: string;
}

export interface AppStateResponse {
  buckets: Bucket[];
  folders: Folder[];
  files: StoredFile[];
  activities: ActivityItem[];
  deletedIds?: {
    buckets: string[];
    folders: string[];
    files: string[];
  };
}
