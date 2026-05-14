from __future__ import annotations

import asyncio
import logging
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from backend.simulation import SimulationEngine

logger = logging.getLogger("dcs")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup / shutdown lifecycle for the simulation engine."""
    logger.info("Digital Consciousness Sandbox starting – seed=%s", engine.seed)
    yield
    logger.info("Shutting down simulation engine")


app = FastAPI(
    title="Digital Consciousness Sandbox",
    version="0.2.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

engine = SimulationEngine()
engine_lock = asyncio.Lock()


class ControlCommand(BaseModel):
    paused: bool | None = None
    speed: float | None = None
    influence: dict[str, Any] | None = None


class ResetCommand(BaseModel):
    seed: int | None = None


# ---------------------------------------------------------------------------
# REST endpoints
# ---------------------------------------------------------------------------


@app.get("/api/health")
async def health() -> dict[str, Any]:
    return {"ok": True, "seed": engine.seed, "tick": engine.tick}


@app.get("/api/state")
async def state() -> dict[str, Any]:
    async with engine_lock:
        return engine.snapshot()


@app.get("/api/stats")
async def stats() -> dict[str, Any]:
    """Lightweight stats endpoint – no per-organism data."""
    async with engine_lock:
        active = engine.active.sum()
        return {
            "tick": engine.tick,
            "seed": engine.seed,
            "paused": engine.paused,
            "speed": engine.speed,
            "organisms": int(active),
            "extinctionEvents": engine.extinction_events,
            "mutationFrequency": round(engine.mutation_frequency, 5),
        }


@app.post("/api/control")
async def control(command: ControlCommand) -> dict[str, Any]:
    async with engine_lock:
        engine.set_control(
            paused=command.paused,
            speed=command.speed,
            influence=command.influence,
        )
        return {"ok": True, "paused": engine.paused, "speed": engine.speed}


@app.post("/api/reset")
async def reset(command: ResetCommand) -> dict[str, Any]:
    async with engine_lock:
        engine.reset(seed=command.seed)
        return engine.snapshot()


@app.get("/api/organisms/{organism_id}")
async def organism(organism_id: int) -> dict[str, Any]:
    async with engine_lock:
        detail = engine.organism_detail(organism_id)
        if detail is None:
            raise HTTPException(status_code=404, detail="Organism not found")
        return detail.__dict__


# ---------------------------------------------------------------------------
# WebSocket – simulation stream
# ---------------------------------------------------------------------------


@app.websocket("/ws/simulation")
async def simulation_socket(websocket: WebSocket) -> None:
    await websocket.accept()

    receive_queue: asyncio.Queue[dict] = asyncio.Queue(maxsize=8)

    async def _reader() -> None:
        """Continuously read incoming messages without blocking the tick loop."""
        try:
            while True:
                data = await websocket.receive_json()
                if isinstance(data, dict):
                    try:
                        receive_queue.put_nowait(data)
                    except asyncio.QueueFull:
                        pass  # drop stale commands
        except (WebSocketDisconnect, RuntimeError):
            pass

    reader_task = asyncio.create_task(_reader())

    try:
        while True:
            # Drain any queued commands
            while not receive_queue.empty():
                try:
                    message = receive_queue.get_nowait()
                except asyncio.QueueEmpty:
                    break
                async with engine_lock:
                    if message.get("type") == "control":
                        engine.set_control(
                            paused=message.get("paused"),
                            speed=message.get("speed"),
                            influence=message.get("influence"),
                        )
                    elif message.get("type") == "reset":
                        engine.reset(seed=message.get("seed"))

            # Advance simulation
            async with engine_lock:
                engine.step(dt=1.0)
                payload = engine.snapshot()

            try:
                await websocket.send_json(payload)
            except (WebSocketDisconnect, RuntimeError):
                break

            await asyncio.sleep(1 / 12)
    except WebSocketDisconnect:
        pass
    finally:
        reader_task.cancel()
        try:
            await reader_task
        except asyncio.CancelledError:
            pass
