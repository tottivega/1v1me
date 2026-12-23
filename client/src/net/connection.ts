import type { ClientMessage, ServerMessage } from '@shared/protocol'

/** Anything a match can be played through: a socket, or practice in this tab. */
export interface Connection {
  send(message: ClientMessage): void
  /** Replaces an ageing socket, if this is a quiet moment. */
  refresh?(): void
  close(): void
}

interface SocketOptions {
  /** Sent on every connect, so it should carry the latest seat token. */
  hello: () => ClientMessage
  onMessage: (message: ServerMessage) => void
  onStatus: (status: 'online' | 'offline') => void
  /** Whether swapping sockets right now would go unnoticed. */
  isQuiet?: () => boolean
}

const KEEPALIVE_MS = 25_000
/** Browsers run timers in hidden tabs once a minute, so allow for more than that. */
const SILENCE_MS = 100_000
const MAX_DELAY_MS = 5000
/** Serverless hosts cut a socket after five minutes. Better to choose the moment ourselves. */
const RENEW_AFTER_MS = 150_000
/** A replacement that has not taken the seat by now never will. */
const RENEW_TIMEOUT_MS = 10_000

function socketUrl(): string {
  const configured = import.meta.env.VITE_SOCKET_URL as string | undefined
  if (configured) return configured
  const { protocol, host } = window.location
  return `${protocol === 'https:' ? 'wss' : 'ws'}://${host}/api/ws`
}

/**
 * A socket that puts itself back together. Reconnecting says hello again with
 * the seat token, and the server answers with the whole current state.
 */
export function openSocket({
  hello,
  onMessage,
  onStatus,
  isQuiet = () => true,
}: SocketOptions): Connection {
  let socket: WebSocket
  let attempts = 0
  let closed = false
  let retry: ReturnType<typeof setTimeout> | undefined
  let heardAt = performance.now()
  let openedAt = performance.now()
  let replacement: WebSocket | null = null
  /** The seat already went to the replacement. */
  let seatMoved = false

  const listen = (current: WebSocket) => {
    socket = current
    heardAt = openedAt = performance.now()
    current.onmessage = (event) => {
      heardAt = performance.now()
      if (current !== socket || closed) return
      const message = JSON.parse(String(event.data)) as ServerMessage
      // While we replace this socket, "your seat moved" is about ourselves.
      if (replacement && message.type === 'error') {
        seatMoved ||= message.code === 'seat_moved'
        return
      }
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
    if (replacement) hangUp(replacement)
    replacement = null
    seatMoved = false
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
    const giveUp = () => {
      clearTimeout(timeout)
      hangUp(next)
      if (replacement !== next) return
      replacement = null
      // Too late to stay: the server no longer listens to the old socket. Start afresh.
      if (seatMoved) socket.close()
    }
    const timeout = setTimeout(giveUp, RENEW_TIMEOUT_MS)
    next.onopen = () => next.send(JSON.stringify(hello()))
    next.onclose = giveUp
    next.onmessage = (event) => {
      const { type } = JSON.parse(String(event.data)) as ServerMessage
      // Refused, as when the stands are full. The old socket still works, so keep it.
      if (type === 'error') return giveUp()
      if (type !== 'welcome' && type !== 'watching') return
      const old = socket
      clearTimeout(timeout)
      replacement = null
      seatMoved = false
      if (old.readyState !== WebSocket.OPEN) {
        // It died in the meantime, and a retry may be on its way.
        clearTimeout(retry)
        onStatus('online')
      }
      listen(next)
      next.onmessage?.(event)
      old.close()
    }
  }

  const refresh = () => {
    const old = performance.now() - openedAt > RENEW_AFTER_MS
    if (old && !replacement && isQuiet() && socket.readyState === WebSocket.OPEN) renew()
  }

  const keepalive = setInterval(() => {
    if (socket.readyState !== WebSocket.OPEN) return
    // A phone that slept can hold a dead socket that still claims to be open.
    if (performance.now() - heardAt > SILENCE_MS) return socket.close()
    socket.send('{"type":"ping"}')
    // A lobby can sit in silence for minutes, with no message to prompt this.
    refresh()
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
    refresh,
    close() {
      closed = true
      clearTimeout(retry)
      clearInterval(keepalive)
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('online', wake)
      hangUp(socket)
      if (replacement) hangUp(replacement)
    },
  }
}

/** Closing mid-handshake logs a console error, so let it open first. */
function hangUp(socket: WebSocket): void {
  socket.onmessage = socket.onclose = null
  if (socket.readyState === WebSocket.CONNECTING) socket.onopen = () => socket.close()
  else socket.close()
}
