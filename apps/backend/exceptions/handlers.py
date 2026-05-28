from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from exceptions.exceptions import DropboxError

def register_exception_handlers(app: FastAPI):
    @app.exception_handler(DropboxError)
    async def dropbox_error_handler(request: Request, exc: DropboxError):
        return JSONResponse(
            status_code=exc.status_code,
            content={"detail": exc.message, "error_type": exc.__class__.__name__}
        )
