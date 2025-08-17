import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

export interface MediaItem {
  id: string;
  sessionId: string;
  purposeCode: string;
  fileName: string;
  localPath: string;
  thumbnailPath?: string;
  size: number;
  capturedAt: Date;
  uploaded: boolean;
  uploadId?: string;
  metadata: Record<string, any>;
}

export interface CaptureSession {
  id: string;
  equipmentId: string;
  equipmentCategory: string;
  userId: string;
  tenantId: string;
  startedAt: Date;
  completedAt?: Date;
  status: 'active' | 'completed' | 'abandoned';
  mediaItems: MediaItem[];
  formData: Record<string, any>;
  progress: {
    requiredPhotos: number;
    capturedPhotos: number;
    completedPhotos: number;
  };
}

interface CaptureState {
  // Current session
  currentSession?: CaptureSession;
  
  // All sessions (drafts)
  sessions: CaptureSession[];
  
  // Purpose definitions
  purposes: Record<string, any>;
  
  // Loading states
  loading: boolean;
  uploading: boolean;
  
  // Actions
  createSession: (equipmentId: string, equipmentCategory: string) => CaptureSession;
  addMediaItem: (sessionId: string, mediaItem: Omit<MediaItem, 'id' | 'sessionId'>) => void;
  updateMediaItem: (sessionId: string, mediaId: string, updates: Partial<MediaItem>) => void;
  removeMediaItem: (sessionId: string, mediaId: string) => void;
  updateFormData: (sessionId: string, formData: Record<string, any>) => void;
  completeSession: (sessionId: string) => void;
  abandonSession: (sessionId: string) => void;
  setCurrentSession: (session?: CaptureSession) => void;
  loadSessions: () => Promise<void>;
  saveSessions: () => Promise<void>;
}

const useAppStore = create<CaptureState>()(
  devtools(
    (set, get) => ({
      // Initial state
      sessions: [],
      purposes: {},
      loading: false,
      uploading: false,
      
      // Actions
      createSession: (equipmentId: string, equipmentCategory: string) => {
        const session: CaptureSession = {
          id: `session_${Date.now()}`,
          equipmentId,
          equipmentCategory,
          userId: 'current_user', // TODO: Get from app store
          tenantId: 'current_tenant', // TODO: Get from app store
          startedAt: new Date(),
          status: 'active',
          mediaItems: [],
          formData: {},
          progress: {
            requiredPhotos: 7, // TODO: Calculate based on equipment category
            capturedPhotos: 0,
            completedPhotos: 0,
          },
        };
        
        set(state => ({
          sessions: [session, ...state.sessions],
          currentSession: session,
        }));
        
        return session;
      },
      
      addMediaItem: (sessionId: string, mediaItem) => {
        const fullMediaItem: MediaItem = {
          ...mediaItem,
          id: `media_${Date.now()}`,
          sessionId,
        };
        
        set(state => ({
          sessions: state.sessions.map(session => 
            session.id === sessionId
              ? {
                  ...session,
                  mediaItems: [...session.mediaItems, fullMediaItem],
                  progress: {
                    ...session.progress,
                    capturedPhotos: session.mediaItems.length + 1,
                  },
                }
              : session
          ),
          currentSession: state.currentSession?.id === sessionId
            ? {
                ...state.currentSession,
                mediaItems: [...state.currentSession.mediaItems, fullMediaItem],
                progress: {
                  ...state.currentSession.progress,
                  capturedPhotos: state.currentSession.mediaItems.length + 1,
                },
              }
            : state.currentSession,
        }));
      },
      
      updateMediaItem: (sessionId: string, mediaId: string, updates) => {
        set(state => ({
          sessions: state.sessions.map(session => 
            session.id === sessionId
              ? {
                  ...session,
                  mediaItems: session.mediaItems.map(item =>
                    item.id === mediaId ? { ...item, ...updates } : item
                  ),
                }
              : session
          ),
          currentSession: state.currentSession?.id === sessionId
            ? {
                ...state.currentSession,
                mediaItems: state.currentSession.mediaItems.map(item =>
                  item.id === mediaId ? { ...item, ...updates } : item
                ),
              }
            : state.currentSession,
        }));
      },
      
      removeMediaItem: (sessionId: string, mediaId: string) => {
        set(state => ({
          sessions: state.sessions.map(session => 
            session.id === sessionId
              ? {
                  ...session,
                  mediaItems: session.mediaItems.filter(item => item.id !== mediaId),
                  progress: {
                    ...session.progress,
                    capturedPhotos: Math.max(0, session.progress.capturedPhotos - 1),
                  },
                }
              : session
          ),
          currentSession: state.currentSession?.id === sessionId
            ? {
                ...state.currentSession,
                mediaItems: state.currentSession.mediaItems.filter(item => item.id !== mediaId),
                progress: {
                  ...state.currentSession.progress,
                  capturedPhotos: Math.max(0, state.currentSession.progress.capturedPhotos - 1),
                },
              }
            : state.currentSession,
        }));
      },
      
      updateFormData: (sessionId: string, formData) => {
        set(state => ({
          sessions: state.sessions.map(session => 
            session.id === sessionId
              ? { ...session, formData: { ...session.formData, ...formData } }
              : session
          ),
          currentSession: state.currentSession?.id === sessionId
            ? { ...state.currentSession, formData: { ...state.currentSession.formData, ...formData } }
            : state.currentSession,
        }));
      },
      
      completeSession: (sessionId: string) => {
        set(state => ({
          sessions: state.sessions.map(session => 
            session.id === sessionId
              ? { ...session, status: 'completed' as const, completedAt: new Date() }
              : session
          ),
          currentSession: state.currentSession?.id === sessionId
            ? { ...state.currentSession, status: 'completed' as const, completedAt: new Date() }
            : state.currentSession,
        }));
      },
      
      abandonSession: (sessionId: string) => {
        set(state => ({
          sessions: state.sessions.map(session => 
            session.id === sessionId
              ? { ...session, status: 'abandoned' as const }
              : session
          ),
          currentSession: state.currentSession?.id === sessionId
            ? undefined
            : state.currentSession,
        }));
      },
      
      setCurrentSession: (session) => {
        set({ currentSession: session });
      },
      
      loadSessions: async () => {
        set({ loading: true });
        try {
          // TODO: Load from local database
          // const sessions = await DatabaseService.getSessions();
          // set({ sessions });
        } finally {
          set({ loading: false });
        }
      },
      
      saveSessions: async () => {
        try {
          // TODO: Save to local database
          // await DatabaseService.saveSessions(get().sessions);
        } catch (error) {
          console.error('Failed to save sessions:', error);
        }
      },
    }),
    {
      name: 'capture-store',
    }
  )
);

export { useAppStore as useCaptureStore };