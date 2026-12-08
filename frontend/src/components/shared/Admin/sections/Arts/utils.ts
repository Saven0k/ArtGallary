
import { parseArtModeration, type Art } from '../../../../../api/arts/main.api';

export type ModerationStatus = 'moderated' | 'pending' | 'rejected';

export const getModerationStatus = (art: Art): ModerationStatus => {
    const obj = parseArtModeration(art.moderate);
    if (!obj) return 'pending';
    if (obj.moderate === true) return 'moderated';
    if (obj.moderate === false) return 'rejected';
    return 'pending';
};
