// The photo way (Phase 1.71, design B2, B3): one press opens the phone's own chooser (camera, photos, files), and the
// chosen files go to the page that asks what to do with them.
// Area: family

import { useNavigate } from 'react-router-dom';
import { familyPath } from '../familyPaths';
import { hold } from '../photo/inHand';
import { useChooser } from '../photo/PhotoInput';

/** { open, input }: `open()` opens the chooser; `input` must stand somewhere on the page. */
export default function usePhotoChooser(childId) {
  const navigate = useNavigate();
  // Only an id travels: with a file in the router's state, Chrome gives null for all of it after "Back".
  return useChooser((files) => navigate(familyPath(childId, 'photo'), { state: { photos: hold(files) } }));
}
