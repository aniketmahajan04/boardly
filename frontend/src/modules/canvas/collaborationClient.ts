import { Client, type IMessage } from "@stomp/stompjs";
import SockJS from "sockjs-client";
import type { ElementDto } from "./types";

export interface CollaborationClientOptions {
  url: string;
  roomId: string;
  jwt: string;
  onElements: (elements: ElementDto[]) => void;
  onCursor: (cursor: { userId: string; cursor: unknown }) => void;
  onPresence?: (presence: unknown) => void;
}

/** STOMP/SockJS room client. Call publishElements for local deltas and publishCursor for pointer updates. */
export function createCollaborationClient(options: CollaborationClientOptions) {
  const { roomId } = options;
  let elementBatch: ElementDto[] = [];
  let elementTimer: ReturnType<typeof setTimeout> | undefined;
  let lastCursorAt = 0;
  let client: Client;
  const parse = <T,>(message: IMessage): T => JSON.parse(message.body) as T;

  client = new Client({
    webSocketFactory: () => new SockJS(options.url),
    connectHeaders: { Authorization: `Bearer ${options.jwt}`, roomId },
    reconnectDelay: 1500,
    onConnect: () => {
      client.subscribe(`/topic/room/${roomId}`, (message) => options.onElements(parse<ElementDto[]>(message)));
      client.subscribe(`/topic/room/${roomId}/cursor`, (message) => options.onCursor(parse(message)));
      client.subscribe(`/topic/room/${roomId}/presence`, (message) => options.onPresence?.(parse(message)));
      client.subscribe(`/user/queue/room/${roomId}/init`, (message) => {
        options.onElements(parse<{ elements: ElementDto[] }>(message).elements);
      });
      client.publish({ destination: `/app/room/${roomId}/init`, body: "{}" });
    },
  });

  return {
    activate: () => client.activate(),
    deactivate: () => client.deactivate(),
    connected: () => client.connected,
    publishElements(elements: ElementDto[]) {
      if (!client.connected) return false;
      elementBatch.push(...elements);
      if (elementTimer) return;
      elementTimer = setTimeout(() => {
        const batch = elementBatch;
        elementBatch = [];
        elementTimer = undefined;
        if (client.connected && batch.length) {
          client.publish({ destination: `/app/room/${roomId}/op`, body: JSON.stringify(batch) });
        }
      }, 50);
      return true;
    },
    publishCursor(cursor: unknown) {
      const now = Date.now();
      if (now - lastCursorAt < 100 || !client.connected) return;
      lastCursorAt = now;
      client.publish({ destination: `/app/room/${roomId}/cursor`, body: JSON.stringify(cursor) });
    },
  };
}
