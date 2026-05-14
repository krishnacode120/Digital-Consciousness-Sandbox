from __future__ import annotations

from collections import defaultdict
from typing import DefaultDict, Iterable

import numpy as np


class SpatialHash:
    def __init__(self, cell_size: float, width: float, height: float) -> None:
        self.cell_size = float(cell_size)
        self.width = float(width)
        self.height = float(height)
        self.cols = max(1, int(np.ceil(width / cell_size)))
        self.rows = max(1, int(np.ceil(height / cell_size)))
        self.cells: DefaultDict[tuple[int, int], list[int]] = defaultdict(list)

    def rebuild(self, positions: np.ndarray, indices: Iterable[int]) -> None:
        self.cells.clear()
        for index in indices:
            x, y = positions[index]
            cell = self._cell(float(x), float(y))
            self.cells[cell].append(int(index))

    def _cell(self, x: float, y: float) -> tuple[int, int]:
        return (int((x % self.width) / self.cell_size), int((y % self.height) / self.cell_size))

    def query_radius(self, point: np.ndarray, radius: float) -> list[int]:
        cx, cy = self._cell(float(point[0]), float(point[1]))
        spread = int(np.ceil(radius / self.cell_size))
        result: list[int] = []
        for dx in range(-spread, spread + 1):
            for dy in range(-spread, spread + 1):
                result.extend(self.cells.get(((cx + dx) % self.cols, (cy + dy) % self.rows), ()))
        return result
