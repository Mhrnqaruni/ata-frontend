// Where a parent writes to us (Phase 1.71, design A9): the contact that the school side's Settings use, told by the
// sign-in options; until it's set, our site, whose contact page has the address.
// Area: family

import { useEffect, useState } from 'react';
import authService from '../../../services/authService';
import { contactHref } from '../../settings/contact';

const SITE = { href: 'https://www.mysmartteach.com', words: 'www.mysmartteach.com' };

/** { href, words } for a link. */
export default function useSupportContact() {
  const [contact, setContact] = useState('');
  useEffect(() => {
    let live = true;
    authService.options().then(({ supportContact }) => {
      if (live) setContact(supportContact);
    });
    return () => {
      live = false;
    };
  }, []);
  const href = contactHref(contact);
  return href ? { href, words: href.replace(/^mailto:|^https:\/\//, '') } : SITE;
}
