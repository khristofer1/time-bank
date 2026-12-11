export function createBreakAlarmAudio(): AudioContext {
  if (typeof AudioContext === 'undefined') {
    throw new Error('Audio playback is not supported by this browser.');
  }

  return new AudioContext();
}

export async function loadBreakAlarmBuffer(
  context: AudioContext,
): Promise<AudioBuffer> {
  const response = await fetch('/sounds/alarm.mp3');
  if (!response.ok) {
    throw new Error(`Could not load the break alarm (HTTP ${response.status}).`);
  }

  return context.decodeAudioData(await response.arrayBuffer());
}

export async function playBreakAlarm(
  context: AudioContext,
  bufferPromise: Promise<AudioBuffer>,
): Promise<void> {
  if (context.state !== 'running') {
    await context.resume();
  }

  if (context.state !== 'running') {
    throw new Error('Audio playback is unavailable. Check your browser settings.');
  }

  const buffer = await bufferPromise;
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(context.destination);
  source.start();
}
