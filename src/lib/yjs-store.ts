import * as Y from 'yjs';
import { WebrtcProvider } from 'y-webrtc';
import { v4 as uuidv4 } from 'uuid';

// 1. Initialize the Yjs Document
export const ydoc = new Y.Doc();

// 2. Set up the WebRTC Provider
// In a real app, you would use a custom signaling server.
// Using the default public signaling servers for the hackathon prototype.
export const provider = new WebrtcProvider('leas-hackathon-room-v1', ydoc);

// 3. Define Shared Data Structures (CRDTs)
// Nodes represent items on our collaborative canvas
export const yNodes = ydoc.getMap('nodes');

// Events simulate the CQRS Event Bus
export const yEvents = ydoc.getArray('events');

export interface CanvasNode {
  id: string;
  type: 'task' | 'note' | 'agent-insight';
  content: string;
  x: number;
  y: number;
  author: string;
  timestamp: number;
  status: 'pending' | 'processing' | 'completed';
}

export interface AppEvent {
  id: string;
  type: string;
  payload: any;
  timestamp: number;
}

// Helper: Add a new node
export const addNode = (content: string, x: number, y: number, type: CanvasNode['type'] = 'task', author = 'User') => {
  const id = uuidv4();
  const node: CanvasNode = {
    id,
    type,
    content,
    x,
    y,
    author,
    timestamp: Date.now(),
    status: 'pending'
  };
  yNodes.set(id, node);
  
  // Publish event
  publishEvent('NODE_CREATED', { nodeId: id, node });
};

// Helper: Update a node
export const updateNode = (id: string, updates: Partial<CanvasNode>) => {
  const node = yNodes.get(id) as CanvasNode | undefined;
  if (node) {
    yNodes.set(id, { ...node, ...updates });
    publishEvent('NODE_UPDATED', { nodeId: id, updates });
  }
};

// Helper: Publish Event
export const publishEvent = (type: string, payload: any) => {
  yEvents.push([{
    id: uuidv4(),
    type,
    payload,
    timestamp: Date.now()
  }]);
};

// Clear all data (for testing)
export const clearData = () => {
  const keys = Array.from(yNodes.keys());
  keys.forEach(key => yNodes.delete(key));
  yEvents.delete(0, yEvents.length);
};
