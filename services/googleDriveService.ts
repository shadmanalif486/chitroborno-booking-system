// @ts-ignore
export const GOOGLE_DRIVE_API_KEY = 'AIzaSyDrAoMF-ZQ5rY9i2rowmCRXPURKjTRDfQk';

export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  thumbnailLink?: string;
  webContentLink?: string;
  webViewLink?: string;
  hasThumbnail: boolean;
  videoMediaMetadata?: any;
}

export const extractFolderId = (url: string): string | null => {
  if (!url) return null;
  
  // If it's already just an ID (alphanumeric with dashes/underscores, typically 25-35 chars)
  if (/^[a-zA-Z0-9_-]{20,}$/.test(url)) {
    return url;
  }

  try {
    // Match /folders/ID
    const match1 = url.match(/folders\/([a-zA-Z0-9_-]+)/);
    if (match1 && match1[1]) return match1[1];
    
    // Match /file/d/ID
    const match2 = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
    if (match2 && match2[1]) return match2[1];
    
    // Match ?id=ID
    const urlObj = new URL(url);
    const idParam = urlObj.searchParams.get('id');
    if (idParam) return idParam;

    return null;
  } catch (e) {
    return null;
  }
};

export const fetchDriveFiles = async (folderId: string): Promise<DriveFile[]> => {
  console.log('Fetching files for folder ID:', folderId);
  // Using a simpler query that works better with shared folders
  const url = `https://www.googleapis.com/drive/v3/files?q='${folderId}'+in+parents&key=${GOOGLE_DRIVE_API_KEY}&fields=files(id,name,mimeType,thumbnailLink,webContentLink,webViewLink,hasThumbnail,videoMediaMetadata)&pageSize=1000&includeItemsFromAllDrives=true&supportsAllDrives=true`;
  
  try {
    const response = await fetch(url);
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.error('Drive API Error:', errorData);
      throw new Error(errorData.error?.message || 'Failed to fetch files from Google Drive');
    }
    const data = await response.json();
    console.log('Drive API Response:', data);
    return data.files || [];
  } catch (error) {
    console.error('Error fetching drive files:', error);
    throw error;
  }
};

export const getDownloadUrl = (fileId: string) => {
  return `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media&key=${GOOGLE_DRIVE_API_KEY}&supportsAllDrives=true`;
};
