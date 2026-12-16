import { useEffect, useState, type FormEvent } from 'react';
import { useAuth0 } from '@auth0/auth0-react';
import { useTranslation } from 'react-i18next';

import {
    getGalleryImages,
    uploadGalleryImage,
    deleteGalleryImage,
} from './galleryApi';

import type { GalleryImage } from './galleryTypes';

import { useAuth } from '@/auth/AuthContext';
import { ROLES } from '@/auth/roles';

import './Gallery.css';

export default function Gallery() {
    const { t } = useTranslation('gallery');
    const { isAuthenticated, getAccessTokenSilently } = useAuth0();
    const { role } = useAuth();

    const canUpload = role === ROLES.Owner;
    const canDelete = role === ROLES.Owner;

    const [images, setImages] = useState<GalleryImage[]>([]);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState('');

    const [showUpload, setShowUpload] = useState(false);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [description, setDescription] = useState('');

    const [selectedImage, setSelectedImage] =
        useState<GalleryImage | null>(null);

    useEffect(() => {
        getGalleryImages()
            .then(setImages)
            .catch(() => setError(t('loadError')))
            .finally(() => setLoading(false));
    }, [t]);

    async function handleUpload(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (!selectedFile || uploading) return;

        if (
            !['image/jpeg', 'image/png', 'image/webp'].includes(
                selectedFile.type,
            )
        ) {
            setError(t('invalidFile'));
            return;
        }

        if (selectedFile.size > 5 * 1024 * 1024) {
            setError(t('fileTooLarge'));
            return;
        }

        try {
            setUploading(true);
            setError('');

            const token = await getAccessTokenSilently();

            if (!token) {
                throw new Error('Unable to retrieve access token.');
            }

            const image = await uploadGalleryImage(
                {
                    file: selectedFile,
                    description,
                },
                token,
            );

            setImages((previous) => [image, ...previous]);

            setSelectedFile(null);
            setDescription('');
            setShowUpload(false);
        } catch {
            setError(t('uploadError'));
        } finally {
            setUploading(false);
        }
    }

    async function handleDelete(id: number) {
        if (!window.confirm(t('confirmDelete'))) return;

        try {
            setError('');

            const token = await getAccessTokenSilently();

            if (!token) {
                throw new Error('Unable to retrieve access token.');
            }

            await deleteGalleryImage(id, token);

            setImages((previous) =>
                previous.filter((image) => image.id !== id),
            );

            setSelectedImage(null);
        } catch {
            setError(t('deleteError'));
        }
    }

    return (
        <main className="gallery-page">
            <header className="gallery-header">
                <span className="gallery-eyebrow">
                    {t('eyebrow')}
                </span>

                <h1>{t('title')}</h1>

                <p>{t('subtitle')}</p>

                {isAuthenticated && canUpload && (
                    <button
                        className="gallery-button"
                        onClick={() => {
                            setError('');
                            setShowUpload(!showUpload);
                        }}
                    >
                        {showUpload
                            ? t('cancel')
                            : t('upload')}
                    </button>
                )}
            </header>

            {error && (
                <p className="gallery-error" role="alert">
                    {error}
                </p>
            )}

            {showUpload && isAuthenticated && canUpload && (
                <form
                    className="gallery-upload-form"
                    onSubmit={handleUpload}
                >
                    <label htmlFor="gallery-file">
                        {t('selectImage')}
                    </label>

                    <input
                        id="gallery-file"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        required
                        onChange={(event) =>
                            setSelectedFile(
                                event.target.files?.[0] ?? null
                            )
                        }
                    />

                    <label htmlFor="gallery-description">
                        {t('description')}
                    </label>

                    <textarea
                        id="gallery-description"
                        value={description}
                        maxLength={500}
                        onChange={(event) =>
                            setDescription(event.target.value)
                        }
                    />

                    <button
                        className="gallery-button"
                        type="submit"
                        disabled={!selectedFile || uploading}
                    >
                        {uploading
                            ? t('uploading')
                            : t('upload')}
                    </button>
                </form>
            )}

            {loading ? (
                <p role="status" className="gallery-status">
                    {t('loading')}
                </p>
            ) : images.length === 0 && !error ? (
                <p className="gallery-status">
                    {t('empty')}
                </p>
            ) : (
                <section
                    className="gallery-grid"
                    aria-label={t('title')}
                >
                    {images.map((image) => (
                        <article
                            className="gallery-card"
                            key={image.id}
                        >
                            <button
                                className="gallery-image-button"
                                onClick={() => setSelectedImage(image)}
                                aria-label={t('viewImage')}
                            >
                                <img
                                    src={image.url}
                                    alt={
                                        image.description ||
                                        t('imageAlt')
                                    }
                                    loading="lazy"
                                />
                            </button>

                            {image.description && (
                                <p className="gallery-caption">
                                    {image.description}
                                </p>
                            )}

                            {isAuthenticated && canDelete && (
                                <button
                                    className="gallery-delete-button"
                                    onClick={() => handleDelete(image.id)}
                                >
                                    {t('delete')}
                                </button>
                            )}
                        </article>
                    ))}
                </section>
            )}

            {selectedImage && (
                <GalleryPreview
                    image={selectedImage}
                    onClose={() => setSelectedImage(null)}
                />
            )}
        </main>
    );
}

function GalleryPreview({
    image,
    onClose,
}: {
    image: GalleryImage;
    onClose: () => void;
}) {
    const { t } = useTranslation('gallery');

    return (
        <div
            className="gallery-overlay"
            onClick={onClose}
        >
            <dialog
                open
                className="gallery-preview"
                aria-label={t('viewImage')}
                onClick={(event) => event.stopPropagation()}
                onKeyDown={(event) => {
                    if (event.key === 'Escape') onClose();
                }}
            >
                <button
                    className="gallery-close-button"
                    onClick={onClose}
                    aria-label={t('close')}
                    autoFocus
                >
                    ×
                </button>

                <img
                    src={image.url}
                    alt={image.description || t('imageAlt')}
                />

                {image.description && (
                    <p>{image.description}</p>
                )}
            </dialog>
        </div>
    );
}