"use client";

import { usePoints } from "./points-store";
import { useTasks, type TaskEvent } from "./tasks-store";

/** One place every player action is reported: task progress and Tycoon Points both read it. */
export function track(e: TaskEvent) {
  useTasks.getState().record(e);
  usePoints.getState().onEvent(e);
}
