// "Add a photo" where a page is missing (Phase 1.71's follow-up, D83): the new one goes behind the old ones, so nothing is
// lost, and "What do you want to do?" shows all of them.
// Area: family

import { useNavigate } from 'react-router-dom';
import { familyPath } from '../familyPaths';
import { hold } from '../photo/inHand';
import { useChooser } from '../photo/PhotoInput';

/** useChooser() for one more photo of `materialId`; without one, it's the first. */
export default function useOneMore(childId, materialId) {
  const navigate = useNavigate();
  return useChooser((picked) =>
    navigate(familyPath(childId, 'photo', materialId), { state: { photos: hold(picked), add: Boolean(materialId) } })
  );
}
