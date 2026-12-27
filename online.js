// Connects two browsers for an online fight. PeerJS introduces them through its free public server,
// then the fight's data goes directly between them. fight.js decides what to send.
const roomPrefix = 'world-beetle-arena-'
// Letters and digits that are hard to mix up when read aloud.
const roomLetters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const createRoomCode = () => Array.from(crypto.getRandomValues(new Uint32Array(5)), n => roomLetters[n % roomLetters.length]).join('')
const cleanRoomCode = text => text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5)

// These servers only tell each browser its own public address. PeerJS also lists two relay servers for networks that
// block direct connections, but their names no longer resolve, so they are left out. A working relay would go here.
const peerOptions = {config: {iceServers: [{urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478']}]}}

class Online {
  // Callbacks: status(text), room(code) once a room is open, joined() when the players are connected,
  // message(data) and ended(reason).
  constructor(callbacks) {
    this.callbacks = callbacks
    this.role = null
    this.connected = false
  }

  host(attempt = 0) {
    this.start('host')
    const code = createRoomCode()
    const peer = this.peer = new Peer(roomPrefix + code, peerOptions)
    peer.on('open', () => this.callbacks.room(code))
    peer.on('connection', connection => {
      // A room holds two players.
      if (this.connection) {
        connection.on('open', () => {
          connection.send({type: 'full'})
          setTimeout(() => connection.close(), 1000)
        })
        return
      }
      if (connection.metadata?.version !== syncVersion) {
        connection.on('open', () => {
          connection.send({type: 'version'})
          setTimeout(() => connection.close(), 1000)
        })
        return
      }
      this.use(connection)
    })
    this.watch(peer, error => {
      if (error.type !== 'unavailable-id' || attempt > 3) return false
      this.close()
      this.host(attempt + 1)
      return true
    })
  }

  join(code) {
    this.start('guest')
    const peer = this.peer = new Peer(peerOptions)
    this.callbacks.status('Connecting to room ' + code + '…')
    peer.on('open', () => {
      if (this.connection) return
      this.use(peer.connect(roomPrefix + code, {reliable: false, serialization: 'json', metadata: {version: syncVersion}}))
    })
    this.watch(peer)
  }

  start(role) {
    this.close()
    this.role = role
  }

  // `handle` may deal with an error first and return true.
  watch(peer, handle = () => false) {
    peer.on('error', error => {
      if (peer !== this.peer || handle(error)) return
      // Losing the matchmaking server does not matter once the players are connected.
      if (this.connected) return
      this.end(error.type === 'peer-unavailable' ? 'No open room has that code.'
        : error.type === 'browser-incompatible' ? 'This browser cannot play online.'
        : 'Could not reach the matchmaking server. Try again in a moment.')
    })
    // Keep an open room reachable while waiting, for example after the computer slept.
    peer.on('disconnected', () => setTimeout(() => {
      if (peer === this.peer && !this.connected && !peer.destroyed && peer.disconnected) peer.reconnect()
    }, 2000))
  }

  use(connection) {
    this.connection = connection
    const drop = reason => {
      if (connection !== this.connection) return
      if (this.role === 'host' && !this.connected) {
        // The guest never got through. Keep the room open for another try.
        clearTimeout(this.timer)
        this.connection = null
        connection.close()
        this.callbacks.status('The other player could not connect. The room is still open.')
      } else this.end(reason)
    }
    const blocked = 'Could not connect to the other player. One of the networks may block direct connections.'
    this.timer = setTimeout(() => drop(blocked), 20000)
    connection.on('open', () => {
      if (connection !== this.connection) return
      clearTimeout(this.timer)
      this.connected = true
      this.callbacks.joined()
    })
    connection.on('data', data => {
      if (connection !== this.connection || !data || typeof data !== 'object') return
      if (data.type === 'full') this.end('That room already has two players.')
      else if (data.type === 'version') this.end('The two players have different versions of the game. Both should reload the page.')
      else this.callbacks.message(data)
    })
    connection.on('close', () => drop('The other player left.'))
    connection.on('error', () => drop(this.connected ? 'The connection was lost.' : blocked))
  }

  send(data) {
    // Skip a message when earlier ones are still waiting. The next one replaces it anyway.
    const {connection} = this
    if (this.connected && connection.open && connection.dataChannel.bufferedAmount < 20000) connection.send(data)
  }

  end(reason) {
    const {role} = this
    this.close()
    this.callbacks.ended(reason, role)
  }

  close() {
    clearTimeout(this.timer)
    const {peer} = this
    this.peer = this.connection = this.role = null
    this.connected = false
    peer?.destroy()
  }
}
