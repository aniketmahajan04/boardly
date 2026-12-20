import { api } from "./api";
import type { ElementDto } from "../modules/canvas/types";

export interface DrawingSummary {
  id: string;
  title: string;
  publicDrawing: boolean;
  updatedAt: string;
}

export interface DrawingDetails extends DrawingSummary {
  elements: ElementDto[];
  appState: Record<string, unknown>;
}

const defaultStyle = {
  stroke: "var(--foreground)",
  strokeWidth: 4,
  fill: null,
  opacity: 1,
  sketchy: false,
  seed: 0,
};

function normalizeDrawing(drawing: DrawingDetails): DrawingDetails {
  return {
    ...drawing,
    elements: (drawing.elements ?? []).map((element) => ({
      ...element,
      points: element.points ?? [],
      style: { ...defaultStyle, ...element.style },
    })),
  };
}

export const drawingsService = {
  async list() {
    const { data } = await api.get<DrawingSummary[]>("/api/drawings");
    return data;
  },

  async create(title: string) {
    const { data } = await api.post<DrawingSummary>("/api/drawings", { title });
    return data;
  },

  async get(id: string) {
    const { data } = await api.get<DrawingDetails>(`/api/drawings/${id}`);
    return normalizeDrawing(data);
  },

  async saveElements(id: string, elements: ElementDto[]) {
    const { data } = await api.patch<DrawingSummary>(`/api/drawings/${id}`, {
      elements,
    });
    return data;
  },

  async setPublic(id: string, isPublic: boolean) {
    const { data } = await api.patch<DrawingSummary>(`/api/drawings/${id}`, {
      isPublic,
    });
    return data;
  },
};
