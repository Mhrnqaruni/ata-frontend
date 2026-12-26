// One small picture of "All your photos and files" with its day. The picture is asked for, with the sign-in, only when it
// comes near the screen; a file, or a picture that can't be opened, shows a sheet with its kind and pages.
// Area: family

import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import DescriptionRounded from '@mui/icons-material/DescriptionRounded';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import { materialQuery } from '../ask/useFiles';
import { familyApi } from '../familyApi';
import { familyPath } from '../familyPaths';
import { parentKeys } from '../parentApi';
import { kindOf } from '../photo/addRules';
import { Parts } from '../ui/parts';
import { shortDay } from './workWords';

const KINDS = { pdf: 'PDF', word: 'Word', slides: 'PowerPoint' };

// True from the first time the element comes near the screen.
function useNear(node) {
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (near || !node.current) return undefined;
    const watch = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: '300px' });
    watch.observe(node.current);
    return () => watch.disconnect();
  }, [near, node]);
  return near;
}

// The address of the first page's small picture, or '' until it's there; `none` when there is none to be had.
function usePicture(childId, item, wanted) {
  const userId = useAuth().user?.id;
  const file = useQuery({
    queryKey: [...parentKeys.photos(userId, childId), 'small', item.materialId],
    queryFn: () => familyApi.materialFile(childId, item.materialId, 0, { small: true }),
    retry: (count, error) => error?.response?.status !== 404 && count < 2,
    enabled: wanted && !!item.isPicture,
    staleTime: Infinity,
  });
  const [address, setAddress] = useState('');
  useEffect(() => {
    if (!file.data) return undefined;
    const made = URL.createObjectURL(file.data);
    setAddress(made);
    return () => URL.revokeObjectURL(made);
  }, [file.data]);
  return { address, none: !item.isPicture || file.isError };
}

// What a file was when it was added, or '' until that's known. We keep a Word file as a PDF, so only its name says it.
function useKind(childId, item, wanted) {
  const query = materialQuery(useAuth().user?.id, childId, item.materialId);
  const { data } = useQuery({ ...query, enabled: wanted && !item.isPicture });
  return KINDS[kindOf({ name: data?.files[0]?.name ?? '' })] ?? '';
}

export default function Shot({ childId, item }) {
  const node = useRef(null);
  const near = useNear(node);
  const picture = usePicture(childId, item, near);
  const kind = useKind(childId, item, near);
  const day = shortDay(item.at);
  const what = item.isPicture ? 'Photo' : kind;
  return (
    <li ref={node}>
      <Link
        className="pa-shot"
        to={familyPath(childId, 'photo', item.materialId)}
        aria-label={`${what || 'File'}: ${day}`}
        data-mst="photo"
      >
        <span>
          {picture.none ? (
            <span className="pa-shot-file">
              <DescriptionRounded aria-hidden />
              {what || '\u00a0' /* its place is kept */}
            </span>
          ) : (
            picture.address && <img src={picture.address} alt="" /> // still coming: an empty tile
          )}
        </span>
        <span className="pa-small">
          <Parts words={!item.isPicture && item.pages > 1 ? `${day}\u00a0· ${item.pages} pages` : day} />
        </span>
      </Link>
    </li>
  );
}
