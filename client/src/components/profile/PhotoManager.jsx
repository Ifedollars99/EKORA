import { useRef, useState } from 'react';
import { ImagePlus, Loader2, Sparkles, Star, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '../ui/Button';
import ConfirmDialog from '../ui/ConfirmDialog';
import { Skeleton } from '../ui/Skeleton';
import { profileApi } from '../../api';
import { assetUrl } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { apiErrorMessage } from '../../utils/errors';
import { cn } from '../../utils/cn';

export default function PhotoManager({ photos = [], onChange, max = 6, className }) {
  const { refresh } = useAuth();
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [dragging, setDragging] = useState(false);

  const applyPhotos = async (nextPhotos) => {
    onChange?.(nextPhotos);
    await refresh();
  };

  const upload = async (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const remaining = max - photos.length;
    if (remaining <= 0) {
      toast.error(`You can keep up to ${max} photos.`);
      return;
    }
    const accepted = [];
    for (const file of files.slice(0, remaining)) {
      if (!['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'].includes(file.type)) {
        toast.error(`${file.name} is not a supported image.`);
        continue;
      }
      if (file.size > 8 * 1024 * 1024) {
        toast.error(`${file.name} is larger than 8MB.`);
        continue;
      }
      accepted.push(file);
    }
    if (!accepted.length) return;

    const formData = new FormData();
    accepted.forEach((file) => formData.append('photos', file, file.name));
    setUploading(true);
    try {
      const response = await profileApi.uploadPhotos(formData);
      await applyPhotos(response.data.photos || []);
      toast.success(response.message || 'Photos added.');
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const setPrimary = async (photoId) => {
    setBusyId(photoId);
    try {
      const response = await profileApi.setPrimaryPhoto(photoId);
      await applyPhotos(response.data.photos || []);
      toast.success('Cover photo updated.');
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setBusyId(null);
    }
  };

  const remove = async () => {
    if (!pendingDelete) return;
    setBusyId(pendingDelete.id);
    try {
      const response = await profileApi.deletePhoto(pendingDelete.id);
      await applyPhotos(response.data.photos || []);
      toast.success('Photo removed.');
      setPendingDelete(null);
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setBusyId(null);
    }
  };

  const pendingCount = photos.filter((photo) => photo.status === 'pending').length;

  return (
    <div className={cn('rounded-3xl border border-ink/[0.06] bg-white p-5 shadow-card sm:p-6', className)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-display text-xl font-semibold text-ink">Your photographs</h2>
            <span className="rounded-full bg-ink/[0.05] px-2 py-0.5 text-[10px] font-bold text-ink/45">
              {photos.length}/{max}
            </span>
          </div>
          <p className="mt-1 max-w-xl text-xs leading-relaxed text-ink/45">
            Use clear, recent photographs of yourself. Your first approved photo becomes your cover.
            {pendingCount ? ` ${pendingCount} awaiting review.` : ''}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          icon={uploading ? undefined : ImagePlus}
          loading={uploading}
          disabled={photos.length >= max}
          onClick={() => inputRef.current?.click()}
        >
          Add photos
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
          multiple
          className="hidden"
          onChange={(event) => upload(event.target.files)}
        />
      </div>

      <div
        className={cn(
          'mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3',
          dragging && 'rounded-2xl ring-2 ring-royal-300 ring-offset-2'
        )}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          upload(event.dataTransfer.files);
        }}
      >
        {photos.map((photo) => (
          <div
            key={photo.id}
            className="group relative aspect-[4/5] overflow-hidden rounded-2xl border border-ink/[0.07] bg-mist"
          >
            <img
              src={assetUrl(photo.url)}
              alt="Your profile"
              className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
              loading="lazy"
            />
            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-1 bg-gradient-to-t from-ink/80 via-ink/20 to-transparent p-2">
              {photo.isPrimary ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-gold-400 px-2 py-1 text-[8px] font-bold uppercase tracking-wide text-ink">
                  <Star size={9} /> Cover
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setPrimary(photo.id)}
                  disabled={busyId === photo.id}
                  className="rounded-full bg-white/90 px-2 py-1 text-[8px] font-bold uppercase tracking-wide text-ink backdrop-blur transition hover:bg-white disabled:opacity-50"
                >
                  {busyId === photo.id ? 'Saving…' : 'Make cover'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setPendingDelete(photo)}
                disabled={busyId === photo.id}
                className="grid h-7 w-7 place-items-center rounded-full bg-white/90 text-ink/60 backdrop-blur transition hover:bg-white hover:text-red-600 disabled:opacity-50"
                aria-label="Delete photo"
              >
                {busyId === photo.id ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
              </button>
            </div>
            {photo.status === 'pending' ? (
              <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-amber-500/95 px-2 py-1 text-[8px] font-bold uppercase tracking-wide text-white shadow-sm">
                <Sparkles size={9} /> In review
              </span>
            ) : null}
          </div>
        ))}

        {photos.length < max ? (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="flex aspect-[4/5] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-ink/12 bg-mist/50 text-ink/35 transition hover:border-royal/30 hover:bg-royal-50/40 hover:text-royal-600 disabled:opacity-50"
          >
            {uploading ? <Loader2 size={22} className="animate-spin" /> : <ImagePlus size={22} />}
            <span className="text-[10px] font-bold uppercase tracking-wide">
              {uploading ? 'Uploading' : 'Add photo'}
            </span>
          </button>
        ) : null}

        {!photos.length && uploading
          ? Array.from({ length: 2 }).map((_, index) => <Skeleton key={index} className="aspect-[4/5] rounded-2xl" />)
          : null}
      </div>

      <p className="mt-3 text-[10px] leading-relaxed text-ink/35">
        Photos are stored securely and processed to remove location metadata. Never upload someone else’s image.
      </p>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={remove}
        title="Remove this photo?"
        description="It will be deleted from your profile and cannot be restored."
        confirmLabel="Remove photo"
        loading={Boolean(busyId && pendingDelete && busyId === pendingDelete.id)}
      />
    </div>
  );
}
