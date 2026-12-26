// "Add a photo" where a page is missing (Phase 1.71's follow-up, D83): the new one goes behind the old ones, so nothing is
// lost, and "What do you want to do?" shows all of them. It stays the same homework: the newer check takes its place.
// Area: family

import { useNavigate } from 'react-router-dom';
import { familyPath } from '../familyPaths';
import { hold } from '../photo/inHand';
import { useChooser } from '../photo/PhotoInput';
import { sheetOf } from '../photo/photoRules';
import { photoOf } from './waiting';

/** useChooser() for one more photo of this homework. What has no photo yet gets its first one. */
export default function useOneMore(childId, activity) {
  const navigate = useNavigate();
  const materialId = photoOf(activity);
  return useChooser((picked) =>
    navigate(familyPath(childId, 'photo', materialId), {
      state: { photos: hold(picked), add: Boolean(materialId), sheet: sheetOf(activity) },
    })
  );
}
