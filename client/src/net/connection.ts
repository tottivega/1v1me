import type { ClientMessage, ServerMessage } from '@shared/protocol'

/** Anything a match can be played through: a socket, or practice in this tab. */
export interface Connection {
  send(message: ClientMessage): void
  close(): void
}

interface SocketOptions {
  /** Sent on every connect, so it should carry the latest seat token. */
  hello: () => ClientMessage
  onMessage: (message: ServerMessage) => void
  onStatus: (status: 'online' | 'offline') => void
}

const KEEPALIVE_MS = 25_000
const SILENCE_MS = 60_000
const MAX_DELAY_MS = 5000

function socketUrl(): string {
  const configured = import.meta.env.VITE_WS_URL as string | undefined
  if (configured) return configured
  const { protocol, host } = window.location
  return `${protocol === 'https:' ? 'wss' : 'ws'}://${host}/api/ws`
}

/**
 * A socket that puts itself back together. Reconnecting says hello again with
 * the seat token, and the server answers with the whole current state.
 */
export function openSocket({ hello, onMessage, onStatus }: SocketOptions): Connection {
  let socket: WebSocket
  let attempts = 0
  let closed = false
  let retry: ReturnType<typeof setTimeout> | undefined
  let heardAt = Date.now()

  const connect = () => {
    clearTimeout(retry)
    const current = new WebSocket(socketUrl())
    socket = current
    heardAt = Date.now()
    current.onopen = () => {
      attempts = 0
      onStatus('online')
      current.send(JSON.stringify(hello()))
    }
    current.onmessage = (event) => {
      heardAt = Date.now()
      if (current === socket && !closed) onMessage(JSON.parse(String(event.data)) as ServerMessage)
    }
    current.onclose = () => {
      if (closed || current !== socket) return
      onStatus('offline')
      retry = setTimeout(connect, Math.min(MAX_DELAY_MS, 250 * 2 ** attempts++))
    }
  }

  const keepalive = setInterval(() => {
    if (socket.readyState !== WebSocket.OPEN) return
    // A phone that slept can hold a dead socket that still claims to be open.
    if (Date.now() - heardAt > SILENCE_MS) return socket.close()
    socket.send('{"type":"ping"}')
  }, KEEPALIVE_MS)

  const wake = () => {
    if (document.visibilityState === 'hidden' || closed) return
    if (socket.readyState === WebSocket.CLOSED) {
      attempts = 0
      connect()
    }
  }
  document.addEventListener('visibilitychange', wake)
  window.addEventListener('online', wake)

  connect()
  return {
    send(message) {
      if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message))
    },
    close() {
      closed = true
      clearTimeout(retry)
      clearInterval(keepalive)
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('online', wake)
      // Closing mid-handshake logs a console error, so let it open first.
      if (socket.readyState === WebSocket.CONNECTING) socket.onopen = () => socket.close()
      else socket.close()
    },
  }
}
