import type { ClientMessage, ServerMessage } from '@shared/protocol'

/** Anything a match can be played through: a socket, or practice in this tab. */
export interface Connection {
  send(message: ClientMessage): void
  /** Call when nothing is happening: a good moment to replace an ageing socket. */
  refresh?(): void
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
/** Serverless hosts cut a socket after five minutes. Better to choose the moment ourselves. */
const RENEW_AFTER_MS = 150_000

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
  let heardAt = performance.now()
  let openedAt = performance.now()
  let replacement: WebSocket | null = null

  const listen = (current: WebSocket) => {
    socket = current
    heardAt = openedAt = performance.now()
    current.onmessage = (event) => {
      heardAt = performance.now()
      if (current !== socket || closed) return
      const message = JSON.parse(String(event.data)) as ServerMessage
      // While we replace this socket, "your seat moved" is about ourselves.
      if (replacement && message.type === 'error') return
      onMessage(message)
    }
    current.onclose = () => {
      if (closed || current !== socket) return
      onStatus('offline')
      retry = setTimeout(connect, Math.min(MAX_DELAY_MS, 250 * 2 ** attempts++))
    }
  }

  const connect = () => {
    clearTimeout(retry)
    const current = new WebSocket(socketUrl())
    listen(current)
    current.onopen = () => {
      attempts = 0
      onStatus('online')
      current.send(JSON.stringify(hello()))
    }
  }

  // The new socket takes the seat before the old one lets go, so nobody sees a gap.
  const renew = () => {
    const next = new WebSocket(socketUrl())
    replacement = next
    next.onopen = () => next.send(JSON.stringify(hello()))
    next.onerror = () => (replacement = null)
    next.onmessage = (event) => {
      const old = socket
      replacement = null
      if (closed) return next.close()
      listen(next)
      next.onmessage?.(event)
      old.close()
    }
  }

  const keepalive = setInterval(() => {
    if (socket.readyState !== WebSocket.OPEN) return
    // A phone that slept can hold a dead socket that still claims to be open.
    if (performance.now() - heardAt > SILENCE_MS) return socket.close()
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
    refresh() {
      const old = performance.now() - openedAt > RENEW_AFTER_MS
      if (old && !replacement && socket.readyState === WebSocket.OPEN) renew()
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
