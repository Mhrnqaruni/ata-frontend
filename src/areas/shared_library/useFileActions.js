// Opening and downloading a file from the Library page, and what the teacher is told when it fails (design §3.3, §4):
// "This file is no longer shared." when it went meanwhile, else a plain "Couldn't open the file" with its reference.
// Area: shared_library

import { useCallback } from 'react';
import { useSnackbar } from '../../hooks/useSnackbar';
import { refusalOf } from '../../services/sharedLibraryService';
import { downloadFile, openFile } from './fileOpen';
import { refreshFiles } from './queries';
import { LIBRARY } from './words';

/** { open(file), download(file) }: each says its own failure in a snackbar, so a row's click never throws. */
export function useFileActions() {
  const { showSnackbar } = useSnackbar();
  const fail = useCallback(
    (error) => {
      if (refusalOf(error) === 'gone') {
        showSnackbar(LIBRARY.gone, 'warning');
        void refreshFiles();
      } else if (error?.code !== 'ERR_CANCELED') {
        showSnackbar(LIBRARY.openFailed, 'error', error?.reference);
      }
    },
    [showSnackbar]
  );
  const open = useCallback((file) => openFile(file).catch(fail), [fail]);
  const download = useCallback((file) => downloadFile(file).catch(fail), [fail]);
  return { open, download };
}
