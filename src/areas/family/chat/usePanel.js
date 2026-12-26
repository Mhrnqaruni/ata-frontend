// What the chat's panel does with the page around it (follow-up 2, K9): the page makes room for it, or can't be reached while
// the panel covers it; Esc and a press on an empty place close it, and the focus goes in and back to where it came from.
// Area: family

import { useEffect, useLayoutEffect, useRef } from 'react';
import { firstInSight, holdStill, onEmptyPress } from './pagePlace';

/**
 * `box` is the panel, right inside the page; `isWide`: the page has room beside it; `covers`: it lies over the page. `opener`
 * is the button that opened it, if one did. `isLeaving`: it's closed, and only still gliding out.
 */
export default function usePanel({ box, isWide, covers, isLeaving, opener, onClose }) {
  const close = useRef(null);
  close.current = onClose;

  useLayoutEffect(() => {
    if (isLeaving) return undefined;
    const page = box.current.parentElement;
    if (isWide && opener.current) holdStill(opener.current); // what was pressed stays at its height
    page.dataset.chat = '';
    return () => {
      if (isWide) holdStill(firstInSight(page));
      delete page.dataset.chat;
    };
  }, [box, isWide, isLeaving, opener]);

  useEffect(() => {
    if (!covers || isLeaving) return undefined;
    const behind = [...box.current.parentElement.children].filter((one) => !one.matches('.pa-chat, .pa-chat-dim'));
    const shut = (inert) => behind.forEach((one) => Object.assign(one, { inert }));
    shut(true);
    return () => shut(false);
  }, [box, covers, isLeaving]);

  // On a phone the page may move under a finger that scrolls the talk (iOS): it goes back to its place.
  const place = useRef(window.scrollY);
  useEffect(() => {
    if (isLeaving && !isWide) window.scrollTo(0, place.current);
  }, [isLeaving, isWide]);

  // In: onto the title, and from the button about all of it into the field, but not where that brings up a keyboard.
  // Out: back to the button.
  useEffect(() => {
    const { current: panel } = box;
    const { current: button } = opener;
    const isTouch = window.matchMedia('(pointer: coarse)').matches;
    if (!isLeaving) {
      const isAll = button?.matches('[data-mst="ask-all"]') && !isTouch;
      if (button) panel.querySelector(isAll ? 'textarea' : 'h2').focus({ preventScroll: true });
      return;
    }
    const isFree = [document.body, null].includes(document.activeElement) || panel.contains(document.activeElement);
    const back = button?.isConnected ? button : panel.parentElement.querySelector('[data-mst="ask-all"]');
    if (isFree) back?.focus({ preventScroll: true });
    panel.inert = true;
  }, [box, isLeaving, opener]);

  useEffect(() => {
    if (isLeaving) return undefined;
    const onKey = ({ key, isComposing }) => {
      if (key === 'Escape' && !isComposing && !document.querySelector('.MuiModal-root')) close.current();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isLeaving]);

  useEffect(() => {
    if (covers || isLeaving) return undefined;
    return onEmptyPress(() => close.current());
  }, [covers, isLeaving]);

  // A phone's keyboard lies over the page: the panel is what's left above it, so that its head and its field are in sight.
  useEffect(() => {
    const view = window.visualViewport;
    if (isWide || !view) return undefined;
    const { style } = box.current;
    const fit = () => {
      if (view.scale > 1.01) return; // she has made it bigger with two fingers
      style.top = `${view.offsetTop}px`;
      style.height = `${view.height}px`;
    };
    fit();
    view.addEventListener('resize', fit);
    view.addEventListener('scroll', fit);
    return () => {
      view.removeEventListener('resize', fit);
      view.removeEventListener('scroll', fit);
      style.top = '';
      style.height = '';
    };
  }, [box, isWide]);
}
