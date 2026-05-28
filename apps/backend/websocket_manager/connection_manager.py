from typing import Dict, List
from fastapi import WebSocket

class ConnectionManager:
    def __init__(self):
        # Maps user_id (int) to list of active WebSockets
        self.active_connections: Dict[int, List[WebSocket]] = {}

    async def connect(self, user_id: int, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.setdefault(user_id, []).append(websocket)

    def disconnect(self, user_id: int, websocket: WebSocket):
        if user_id in self.active_connections:
            if websocket in self.active_connections[user_id]:
                self.active_connections[user_id].remove(websocket)
            if not self.active_connections[user_id]:
                del self.active_connections[user_id]

    async def send_personal_message(self, message: dict, websocket: WebSocket):
        await websocket.send_json(message)

    async def broadcast_to_user(self, user_id: int, message: dict, exclude_websocket: WebSocket = None):
        if user_id in self.active_connections:
            for connection in self.active_connections[user_id]:
                if connection != exclude_websocket:
                    try:
                        await connection.send_json(message)
                    except Exception:
                        # If a connection is dead, we'll let disconnect clean it up,
                        # or ignore errors during broadcast
                        pass

# Global instance of ConnectionManager
manager = ConnectionManager()
