import type { VoiceConversation } from '@elevenlabs/client'
import { AWA_AGENT_ID } from './config'
import { isSlide, type SlideId } from './slides'

// The live conversation with the agent (ElevenLabs Agents, docs/awa.md): the official web SDK, loaded only when
// « Démarrer » is pressed (its own chunk: the game's bundle doesn't carry it). WebRTC by default (the browser's echo
// cancellation, the lowest latency), the WebSocket with ?ws=1. The agent is public, but only from lifeinbabi.com and
// localhost, one conversation at a time: nothing secret is on the page.

export type Handlers = {
  onConnected: () => void
  onMode: (speaking: boolean) => void
  onAgentText: (text: string) => void
  onUserText: (text: string) => void
  onInterrupted: () => void
  onSlide: (slide: SlideId) => void
  onEnded: (why: string) => void
  onError: (message: string) => void
}

export type Live = {
  levels: () => { input: number; output: number }
  mute: (muted: boolean) => void
  stop: () => Promise<void>
}

export async function startAwa(h: Handlers, { websocket = false } = {}): Promise<Live> {
  if (!AWA_AGENT_ID) throw new Error("L'agent n'est pas encore créé (scripts/awa/agent.mjs).")
  // The mic asked first, in the click: the browser's prompt, before anything connects.
  const probe = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
  probe.getTracks().forEach((tr) => tr.stop())
  const { Conversation } = await import('@elevenlabs/client')
  const conv = (await Conversation.startSession({
    agentId: AWA_AGENT_ID,
    connectionType: websocket ? 'websocket' : 'webrtc',
    textOnly: false,
    stripAudioTags: true,
    clientTools: {
      show: (p: { slide?: unknown }) => {
        if (!isSlide(p?.slide)) return 'diapo inconnue'
        h.onSlide(p.slide)
        return 'ok'
      },
    },
    onConnect: () => h.onConnected(),
    onModeChange: ({ mode }) => h.onMode(mode === 'speaking'),
    onMessage: ({ message, role }) => (role === 'agent' ? h.onAgentText(message) : h.onUserText(message)),
    onAgentResponseCorrection: ({ corrected_agent_response }) => h.onAgentText(corrected_agent_response),
    onInterruption: () => h.onInterrupted(),
    onDisconnect: (d) => h.onEnded(d.reason === 'error' ? d.message || 'erreur' : d.reason),
    onError: (message) => h.onError(message),
  })) as VoiceConversation
  return {
    levels: () => ({ input: conv.getInputVolume(), output: conv.getOutputVolume() }),
    mute: (m) => conv.setMicMuted(m),
    stop: () => conv.endSession(),
  }
}
