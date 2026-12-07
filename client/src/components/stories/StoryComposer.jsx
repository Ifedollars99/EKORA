import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  CircleStop,
  ImagePlus,
  Lock,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  UsersRound,
  Video,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import Avatar from '../ui/Avatar';
import { Textarea } from '../ui/Field';
import { storiesApi } from '../../api';
import { apiErrorMessage } from '../../utils/errors';
import { cn } from '../../utils/cn';

const EMOJIS = ['✨', '😂', '❤️', '🔥', '🥂', '😍', '🙌', '🌙'];
const COLORS = ['#FFFFFF', '#F7D58B', '#FFB4A2', '#A7D8FF', '#C7F9CC', '#F6C6EA'];
const MAX_OVERLAYS = 8;
const MAX_VIDEO_SECONDS = 30;
const MAX_VIDEO_BYTES = 30 * 1024 * 1024;
const CAPTION_LIMIT = 300;

function readVideoDuration(url) {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.onloadedmetadata = () => {
      const duration = Number.isFinite(video.duration) ? video.duration * 1000 : null;
      video.src = '';
      resolve(duration);
    };
    video.onerror = () => {
      video.src = '';
      resolve(null);
    };
    video.src = url;
  });
}

function formatSeconds(value) {
  const seconds = Math.floor(value / 1000);
  return `0:${String(seconds).padStart(2, '0')}`;
}

function Overlay({ overlay, selected, onSelect }) {
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onSelect();
      }}
      className={cn(
        'pointer-events-auto absolute z-20 max-w-[85%] cursor-pointer select-none rounded-lg px-1.5 py-0.5 text-center font-bold leading-tight outline-none transition',
        selected ? 'ring-2 ring-gold-300/90' : 'ring-1 ring-transparent hover:ring-white/40'
      )}
      style={{
        left: `${overlay.x}%`,
        top: `${overlay.y}%`,
        color: overlay.color,
        fontSize: `${overlay.size}px`,
        transform: `translate(-50%, -50%) rotate(${overlay.rotation || 0}deg)`,
        textShadow: '0 3px 18px rgba(0,0,0,0.55)',
        filter: overlay.type === 'emoji' ? 'drop-shadow(0 3px 10px rgba(0,0,0,0.35))' : undefined,
      }}
      aria-label="Select overlay"
    >
      {overlay.text}
    </button>
  );
}

export default function StoryComposer({ open, onClose, onCreated }) {
  const [options, setOptions] = useState({ people: [], communities: [], matchesCount: 0 });
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [media, setMedia] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [overlays, setOverlays] = useState([]);
  const [selectedOverlay, setSelectedOverlay] = useState(-1);
  const [audience, setAudience] = useState({ matches: false, communities: [], users: [] });
  const [peopleSearch, setPeopleSearch] = useState('');
  const [showAllPeople, setShowAllPeople] = useState(false);
  const [posting, setPosting] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [cameraError, setCameraError] = useState('');

  const fileRef = useRef(null);
  const cameraRef = useRef(null);
  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const recordStartedRef = useRef(0);
  const recordTimerRef = useRef(null);
  const cancelRecordingRef = useRef(false);
  const previewUrlRef = useRef('');

  const selectedMediaOverlay = overlays[selectedOverlay] || null;

  const hasAudience =
    audience.matches || audience.communities.length > 0 || audience.users.length > 0;

  const filteredPeople = useMemo(() => {
    const query = peopleSearch.trim().toLowerCase();
    const list = query
      ? options.people.filter(
          (person) =>
            person.firstName.toLowerCase().includes(query) ||
            person.communities.some((community) => community.name.toLowerCase().includes(query))
        )
      : options.people;
    return showAllPeople || query ? list : list.slice(0, 8);
  }, [options.people, peopleSearch, showAllPeople]);

  const selectedPeople = useMemo(
    () => options.people.filter((person) => audience.users.includes(person.id)),
    [options.people, audience.users]
  );

  const setPreview = (url) => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = url || '';
    setPreviewUrl(url || '');
  };

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (cameraRef.current) cameraRef.current.srcObject = null;
    setCameraActive(false);
  };

  const stopRecordingTimer = () => {
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
  };

  const stopCamera = () => {
    cancelRecordingRef.current = true;
    stopRecordingTimer();
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = null;
      try {
        recorder.stop();
      } catch {
        // The recorder may already be stopping.
      }
    }
    recorderRef.current = null;
    stopStream();
    setRecording(false);
    setElapsed(0);
  };

  const reset = () => {
    stopCamera();
    setMedia(null);
    setPreview('');
    setCaption('');
    setOverlays([]);
    setSelectedOverlay(-1);
    setAudience({ matches: false, communities: [], users: [] });
    setPeopleSearch('');
    setShowAllPeople(false);
    setCameraError('');
    setPosting(false);
  };

  useEffect(() => {
    if (!open) return undefined;
    reset();
    setOptionsLoading(true);
    storiesApi
      .audienceOptions()
      .then((data) => {
        setOptions({
          people: data.people || [],
          communities: data.communities || [],
          matchesCount: data.matchesCount || 0,
        });
      })
      .catch((error) => toast.error(apiErrorMessage(error)))
      .finally(() => setOptionsLoading(false));
    return undefined;
    // Reset intentionally runs only when the composer opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    return () => {
      stopCamera();
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
    // Cleanup on unmount only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const chooseFile = async (file) => {
    if (!file) return;
    setCameraError('');
    stopCamera();
    if (file.type?.startsWith('image/')) {
      setMedia({ file, kind: 'image', durationMs: null });
      setPreview(URL.createObjectURL(file));
      setSelectedOverlay(-1);
      return;
    }
    if (file.type?.startsWith('video/')) {
      if (file.size > MAX_VIDEO_BYTES) {
        toast.error('Videos must be smaller than 30MB.');
        return;
      }
      const url = URL.createObjectURL(file);
      const durationMs = await readVideoDuration(url);
      if (durationMs && durationMs > MAX_VIDEO_SECONDS * 1000 + 500) {
        URL.revokeObjectURL(url);
        toast.error('Keep story videos to 30 seconds or less.');
        return;
      }
      setMedia({ file, kind: 'video', durationMs });
      setPreview(url);
      setSelectedOverlay(-1);
      return;
    }
    toast.error('Choose a photo or short video.');
  };

  const startCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera recording is not available in this browser. You can upload a video instead.');
      return;
    }
    setCameraError('');
    try {
      stopStream();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1080 }, height: { ideal: 1920 } },
        audio: true,
      });
      streamRef.current = stream;
      setMedia(null);
      setPreview('');
      setCameraActive(true);
      window.setTimeout(() => {
        if (cameraRef.current) {
          cameraRef.current.srcObject = stream;
          cameraRef.current.play().catch(() => {});
        }
      }, 0);
    } catch {
      setCameraError('We could not open your camera. Check permissions or upload a video instead.');
    }
  };

  const startRecording = () => {
    const stream = streamRef.current;
    if (!stream || !window.MediaRecorder) {
      setCameraError('Video recording is not available in this browser. Upload a video instead.');
      return;
    }
    const candidates = [
      'video/mp4;codecs=h264,aac',
      'video/mp4',
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ];
    const mimeType =
      candidates.find((type) => window.MediaRecorder.isTypeSupported?.(type)) || 'video/webm';
    let recorder;
    try {
      recorder = new window.MediaRecorder(stream, { mimeType });
    } catch {
      recorder = new window.MediaRecorder(stream);
    }
    chunksRef.current = [];
    cancelRecordingRef.current = false;
    recorderRef.current = recorder;
    recordStartedRef.current = Date.now();
    setElapsed(0);
    setRecording(true);

    recorder.ondataavailable = (event) => {
      if (event.data?.size) chunksRef.current.push(event.data);
    };
    recorder.onstop = () => {
      stopRecordingTimer();
      const durationMs = Date.now() - recordStartedRef.current;
      const resolvedType = recorder.mimeType || mimeType || 'video/webm';
      const chunks = chunksRef.current;
      chunksRef.current = [];
      setRecording(false);
      stopStream();
      if (cancelRecordingRef.current || !chunks.length) return;
      const extension = resolvedType.includes('mp4') ? 'mp4' : 'webm';
      const file = new File(chunks, `story-${Date.now()}.${extension}`, {
        type: resolvedType.split(';')[0],
      });
      setMedia({ file, kind: 'video', durationMs });
      setPreview(URL.createObjectURL(file));
      setSelectedOverlay(-1);
    };

    recorder.start(1000);
    recordTimerRef.current = window.setInterval(() => {
      const nextElapsed = Date.now() - recordStartedRef.current;
      setElapsed(nextElapsed);
      if (nextElapsed >= MAX_VIDEO_SECONDS * 1000) stopRecording();
    }, 200);
  };

  const stopRecording = () => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        // Ignore an already stopped recorder.
      }
    }
  };

  const addTextOverlay = () => {
    if (overlays.length >= MAX_OVERLAYS) {
      toast.error('Add up to 8 overlays.');
      return;
    }
    setOverlays((current) => [
      ...current,
      { type: 'text', text: 'Your text', x: 50, y: 50, size: 30, color: '#FFFFFF', rotation: 0 },
    ]);
    setSelectedOverlay(overlays.length);
  };

  const addEmojiOverlay = (emoji) => {
    if (overlays.length >= MAX_OVERLAYS) {
      toast.error('Add up to 8 overlays.');
      return;
    }
    setOverlays((current) => [
      ...current,
      { type: 'emoji', text: emoji, x: 50, y: 50, size: 48, color: '#FFFFFF', rotation: 0 },
    ]);
    setSelectedOverlay(overlays.length);
  };

  const updateSelectedOverlay = (patch) => {
    if (selectedOverlay < 0) return;
    setOverlays((current) =>
      current.map((overlay, index) => (index === selectedOverlay ? { ...overlay, ...patch } : overlay))
    );
  };

  const removeSelectedOverlay = () => {
    if (selectedOverlay < 0) return;
    setOverlays((current) => current.filter((_, index) => index !== selectedOverlay));
    setSelectedOverlay(-1);
  };

  const toggleCommunity = (communityId) => {
    setAudience((current) => ({
      ...current,
      communities: current.communities.includes(communityId)
        ? current.communities.filter((id) => id !== communityId)
        : [...current.communities, communityId],
    }));
  };

  const togglePerson = (personId) => {
    setAudience((current) => ({
      ...current,
      users: current.users.includes(personId)
        ? current.users.filter((id) => id !== personId)
        : [...current.users, personId],
    }));
  };

  const handlePost = async () => {
    if (!media?.file) {
      toast.error('Choose a photo or short video first.');
      return;
    }
    if (!hasAudience) {
      toast.error('Choose who can see this story. Everyone is not an option.');
      return;
    }
    if (overlays.some((overlay) => !overlay.text.trim())) {
      toast.error('Every overlay needs some text.');
      return;
    }
    const formData = new FormData();
    formData.append('media', media.file);
    formData.append('caption', caption.trim());
    formData.append('overlays', JSON.stringify(overlays));
    formData.append('audience', JSON.stringify(audience));
    if (media.kind === 'video' && media.durationMs) {
      formData.append('durationMs', String(Math.min(30000, Math.round(media.durationMs))));
    }
    setPosting(true);
    try {
      const response = await storiesApi.create(formData);
      toast.success(response.message || 'Your story is live for 24 hours.');
      onCreated?.(response.data?.story);
      reset();
      onClose?.();
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setPosting(false);
    }
  };

  const close = () => {
    if (posting) return;
    reset();
    onClose?.();
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="New story"
      description="Private by default. Choose exactly who can see it, and it disappears after 24 hours."
      size="xl"
      bodyClassName="!p-0"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-ink/45">
            <Lock size={12} className="text-gold-600" /> No public audience. No permanent posts.
          </p>
          <div className="flex gap-2">
            <Button variant="outline" onClick={close} disabled={posting}>
              Cancel
            </Button>
            <Button
              variant="gold"
              icon={Send}
              onClick={handlePost}
              loading={posting}
              disabled={!media || !hasAudience}
            >
              Share privately
            </Button>
          </div>
        </div>
      }
    >
      <div className="grid min-h-0 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
        <div className="relative flex min-h-[430px] flex-col overflow-hidden bg-ink text-white lg:min-h-[560px]">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_0%,rgba(200,155,60,0.22),transparent_42%),radial-gradient(circle_at_90%_90%,rgba(36,87,197,0.35),transparent_50%)]" />
          <div className="relative z-10 flex min-h-0 flex-1 items-center justify-center p-4">
            {previewUrl ? (
              <div className="relative flex h-full max-h-[520px] w-full items-center justify-center">
                {media?.kind === 'video' ? (
                  <video
                    src={previewUrl}
                    className="max-h-[500px] w-full rounded-2xl object-contain"
                    controls
                    playsInline
                  />
                ) : (
                  <img
                    src={previewUrl}
                    alt="Story preview"
                    className="max-h-[500px] w-full rounded-2xl object-contain"
                  />
                )}
                <div className="pointer-events-none absolute inset-0 rounded-2xl">
                  {overlays.map((overlay, index) => (
                    <Overlay
                      key={`${overlay.type}-${index}`}
                      overlay={overlay}
                      selected={selectedOverlay === index}
                      onSelect={() => setSelectedOverlay(index)}
                    />
                  ))}
                </div>
              </div>
            ) : cameraActive ? (
              <div className="relative flex h-full max-h-[520px] w-full items-center justify-center overflow-hidden rounded-2xl bg-black">
                <video
                  ref={cameraRef}
                  autoPlay
                  muted
                  playsInline
                  className="h-full w-full -scale-x-100 object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 bg-gradient-to-t from-black/75 to-transparent px-4 pb-5 pt-12">
                  {recording ? (
                    <>
                      <span className="inline-flex items-center gap-2 rounded-full bg-red-600/90 px-3 py-1.5 text-[11px] font-bold">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
                        Recording · {formatSeconds(elapsed)} / 0:30
                      </span>
                      <button
                        type="button"
                        onClick={stopRecording}
                        className="grid h-16 w-16 place-items-center rounded-full border-4 border-white/80 bg-red-600 text-white transition hover:scale-105"
                        aria-label="Stop recording"
                      >
                        <CircleStop size={24} />
                      </button>
                    </>
                  ) : (
                    <>
                      <p className="text-[11px] font-medium text-white/65">Up to 30 seconds</p>
                      <button
                        type="button"
                        onClick={startRecording}
                        className="grid h-16 w-16 place-items-center rounded-full border-4 border-white/80 bg-red-600 text-white transition hover:scale-105"
                        aria-label="Start recording"
                      >
                        <Video size={24} />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="text-[11px] font-semibold text-white/60 hover:text-white"
                  >
                    Close camera
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex w-full max-w-sm flex-col items-center px-4 text-center">
                <span className="grid h-16 w-16 place-items-center rounded-3xl bg-white/10 text-gold-300">
                  <ImagePlus size={26} />
                </span>
                <h3 className="mt-4 font-display text-2xl font-semibold">A moment worth sharing</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-white/50">
                  Choose a photo or short video. Add a caption, emoji or a simple text overlay.
                </p>
                <div className="mt-5 flex w-full flex-col gap-2">
                  <Button variant="gold" icon={ImagePlus} onClick={() => fileRef.current?.click()}>
                    Choose photo or video
                  </Button>
                  <Button
                    variant="outline"
                    icon={Camera}
                    className="border-white/20 bg-white/5 text-white hover:bg-white/10"
                    onClick={startCamera}
                  >
                    Record a video
                  </Button>
                </div>
                {cameraError ? (
                  <p className="mt-3 text-[11px] leading-relaxed text-rose-200">{cameraError}</p>
                ) : null}
              </div>
            )}
          </div>

          {previewUrl ? (
            <div className="relative z-20 flex flex-wrap items-center gap-2 border-t border-white/10 bg-black/25 px-4 py-3">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[10px] font-bold text-white/80 transition hover:bg-white/15"
              >
                <RefreshCw size={12} /> Replace
              </button>
              <button
                type="button"
                onClick={addTextOverlay}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[10px] font-bold text-white/80 transition hover:bg-white/15"
              >
                <Plus size={12} /> Text
              </button>
              {EMOJIS.slice(0, 5).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => addEmojiOverlay(emoji)}
                  className="grid h-7 w-7 place-items-center rounded-full bg-white/10 text-sm transition hover:bg-white/20"
                  aria-label={`Add ${emoji} overlay`}
                >
                  {emoji}
                </button>
              ))}
              {cameraError ? <span className="text-[10px] text-rose-200">{cameraError}</span> : null}
            </div>
          ) : null}

          {selectedMediaOverlay ? (
            <div className="relative z-20 border-t border-white/10 bg-black/35 px-4 py-3">
              <div className="flex items-center gap-2">
                {selectedMediaOverlay.type === 'text' ? (
                  <input
                    value={selectedMediaOverlay.text}
                    onChange={(event) => updateSelectedOverlay({ text: event.target.value.slice(0, 120) })}
                    className="min-w-0 flex-1 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white outline-none placeholder:text-white/35 focus:border-gold-300"
                    placeholder="Write something"
                    maxLength={120}
                  />
                ) : (
                  <span className="flex-1 text-2xl">{selectedMediaOverlay.text}</span>
                )}
                <button
                  type="button"
                  onClick={removeSelectedOverlay}
                  className="grid h-8 w-8 place-items-center rounded-full bg-red-500/20 text-rose-200 hover:bg-red-500/30"
                  aria-label="Remove overlay"
                >
                  <Trash2 size={14} />
                </button>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="text-[9px] font-bold uppercase tracking-wider text-white/35">Place</span>
                {[
                  ['Top', 20],
                  ['Middle', 50],
                  ['Bottom', 78],
                ].map(([label, y]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => updateSelectedOverlay({ y })}
                    className={cn(
                      'rounded-full px-2.5 py-1 text-[10px] font-bold transition',
                      Math.abs(selectedMediaOverlay.y - y) < 1
                        ? 'bg-gold-400 text-ink'
                        : 'bg-white/10 text-white/65 hover:bg-white/15'
                    )}
                  >
                    {label}
                  </button>
                ))}
                {COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => updateSelectedOverlay({ color })}
                    className={cn(
                      'h-5 w-5 rounded-full border-2 transition',
                      selectedMediaOverlay.color === color ? 'border-gold-300' : 'border-white/20'
                    )}
                    style={{ backgroundColor: color }}
                    aria-label={`Use ${color}`}
                  />
                ))}
              </div>
            </div>
          ) : null}

          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic,image/heif,video/mp4,video/webm,video/quicktime"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              chooseFile(file);
            }}
          />
        </div>

        <div className="min-w-0 space-y-5 p-5 sm:p-6">
          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="story-caption" className="label mb-0">
                Caption
              </label>
              <span className="text-[10px] font-medium text-ink/35">
                {caption.length}/{CAPTION_LIMIT}
              </span>
            </div>
            <Textarea
              id="story-caption"
              value={caption}
              onChange={(event) => setCaption(event.target.value.slice(0, CAPTION_LIMIT))}
              placeholder="Add a little context, a thought, or a favourite line…"
              className="mt-1.5 min-h-[90px]"
              maxLength={CAPTION_LIMIT}
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="label mb-0">Overlays</p>
                <p className="mt-0.5 text-[11px] text-ink/40">Tap an overlay on the preview to edit it.</p>
              </div>
              <span className="text-[10px] font-bold text-ink/35">{overlays.length}/{MAX_OVERLAYS}</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={addTextOverlay}
                className="inline-flex items-center gap-1 rounded-full border border-ink/10 bg-white px-3 py-1.5 text-[10px] font-bold text-ink/65 hover:border-gold-400 hover:text-ink"
              >
                <Plus size={12} /> Text
              </button>
              {EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => addEmojiOverlay(emoji)}
                  className="grid h-8 w-8 place-items-center rounded-full bg-mist text-base transition hover:bg-gold-50"
                  aria-label={`Add ${emoji} overlay`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-gold-500/20 bg-gold-50/45 p-4">
            <div className="flex items-start gap-2.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-white text-gold-700 shadow-sm">
                <Lock size={16} />
              </span>
              <div className="min-w-0">
                <p className="font-display text-lg font-semibold text-ink">Who can see this?</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-ink/50">
                  Choose one or more audiences. There is no “everyone” option.
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2">
              <button
                type="button"
                onClick={() => setAudience((current) => ({ ...current, matches: !current.matches }))}
                className={cn(
                  'flex w-full items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition',
                  audience.matches
                    ? 'border-gold-500/40 bg-white shadow-sm'
                    : 'border-transparent bg-white/60 hover:bg-white'
                )}
              >
                <span
                  className={cn(
                    'grid h-5 w-5 shrink-0 place-items-center rounded-md border',
                    audience.matches ? 'border-gold-500 bg-gold-500 text-ink' : 'border-ink/20 bg-white'
                  )}
                >
                  {audience.matches ? <Check size={13} /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-bold text-ink">All my matches</span>
                  <span className="block text-[10px] text-ink/45">
                    {options.matchesCount
                      ? `${options.matchesCount} active match${options.matchesCount === 1 ? '' : 'es'}`
                      : 'No active matches yet'}
                  </span>
                </span>
                <Sparkles size={15} className="text-gold-600" />
              </button>

              {options.communities.length ? (
                <div className="rounded-2xl bg-white/60 p-2">
                  <p className="px-1 pb-1.5 text-[9px] font-bold uppercase tracking-[0.16em] text-ink/35">
                    Communities
                  </p>
                  <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
                    {options.communities.map((community) => {
                      const selected = audience.communities.includes(community.id);
                      return (
                        <button
                          key={community.id}
                          type="button"
                          onClick={() => toggleCommunity(community.id)}
                          className={cn(
                            'flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left transition',
                            selected ? 'bg-gold-50' : 'hover:bg-white'
                          )}
                        >
                          <span
                            className={cn(
                              'grid h-4 w-4 shrink-0 place-items-center rounded border',
                              selected ? 'border-gold-500 bg-gold-500 text-ink' : 'border-ink/20 bg-white'
                            )}
                          >
                            {selected ? <Check size={11} /> : null}
                          </span>
                          <Avatar src={community.avatar} name={community.name} size="xs" />
                          <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-ink/70">
                            {community.name}
                          </span>
                          <span className="text-[9px] font-medium text-ink/35">{community.memberCount}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              <div className="rounded-2xl bg-white/60 p-2">
                <div className="flex items-center justify-between gap-2 px-1 pb-1.5">
                  <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-ink/35">
                    Specific people
                  </p>
                  <span className="text-[9px] font-bold text-gold-700">{audience.users.length} selected</span>
                </div>
                <input
                  value={peopleSearch}
                  onChange={(event) => setPeopleSearch(event.target.value)}
                  placeholder="Search matches and community members"
                  className="mb-1.5 w-full rounded-xl border border-ink/10 bg-white px-2.5 py-1.5 text-[11px] outline-none focus:border-gold-400"
                />
                {optionsLoading ? (
                  <p className="px-2 py-3 text-center text-[10px] text-ink/40">Loading your people…</p>
                ) : filteredPeople.length ? (
                  <div className="max-h-44 space-y-1 overflow-y-auto pr-1">
                    {filteredPeople.map((person) => {
                      const selected = audience.users.includes(person.id);
                      return (
                        <button
                          key={person.id}
                          type="button"
                          onClick={() => togglePerson(person.id)}
                          className={cn(
                            'flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left transition',
                            selected ? 'bg-gold-50' : 'hover:bg-white'
                          )}
                        >
                          <span
                            className={cn(
                              'grid h-4 w-4 shrink-0 place-items-center rounded border',
                              selected ? 'border-gold-500 bg-gold-500 text-ink' : 'border-ink/20 bg-white'
                            )}
                          >
                            {selected ? <Check size={11} /> : null}
                          </span>
                          <Avatar src={person.photo} name={person.firstName} size="xs" />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1.5">
                              <span className="truncate text-[11px] font-bold text-ink/75">
                                {person.firstName} {person.lastInitial ? `${person.lastInitial}.` : ''}
                              </span>
                              {person.isMatch ? (
                                <span className="rounded-full bg-royal-50 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide text-royal-700">
                                  Match
                                </span>
                              ) : null}
                            </span>
                            {person.communities.length ? (
                              <span className="block truncate text-[9px] text-ink/35">
                                {person.communities.map((community) => community.name).join(' · ')}
                              </span>
                            ) : null}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="px-2 py-3 text-center text-[10px] leading-relaxed text-ink/40">
                    {options.people.length
                      ? 'No one matches that search.'
                      : 'Match with someone or join a community to share with people here.'}
                  </p>
                )}
                {!peopleSearch && options.people.length > 8 ? (
                  <button
                    type="button"
                    onClick={() => setShowAllPeople((current) => !current)}
                    className="mt-1 w-full rounded-lg py-1.5 text-[10px] font-bold text-royal-600 hover:bg-royal-50"
                  >
                    {showAllPeople ? 'Show fewer people' : `Show all ${options.people.length} people`}
                  </button>
                ) : null}
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {audience.matches ? <span className="chip bg-white text-gold-700">Matches</span> : null}
              {audience.communities.map((communityId) => {
                const community = options.communities.find((item) => item.id === communityId);
                return community ? (
                  <span key={communityId} className="chip bg-white text-ink/60">
                    {community.name}
                  </span>
                ) : null;
              })}
              {selectedPeople.map((person) => (
                <span key={person.id} className="chip bg-white text-ink/60">
                  {person.firstName}
                </span>
              ))}
            </div>
            {!hasAudience ? (
              <p className="mt-3 flex items-center gap-1.5 text-[10px] font-semibold text-rose-600">
                <UsersRound size={12} /> Choose at least one person, match or community.
              </p>
            ) : (
              <p className="mt-3 flex items-center gap-1.5 text-[10px] font-semibold text-emerald-700">
                <Check size={12} /> Your audience is set.
              </p>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
