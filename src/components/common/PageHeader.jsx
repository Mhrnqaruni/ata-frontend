// The title row at the top of a page: back button, breadcrumbs, title, subtitle and action buttons.
// It sticks to the top and condenses into a glass bar once the page has scrolled (unless the page turns that off).
// Area: platform

// The page's title row: breadcrumbs, the title, an optional line under it and up to two actions.
// It sticks to the top as the page scrolls and condenses into a glass bar once the page has moved
// (a 1px sentinel above it is watched, so nothing is measured while scrolling). stick=false lets it scroll away with
// the page, uncondensed: the review page does that below 1200 px, where the bar would cover the card a jump lands on.

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { Breadcrumbs, IconButton, Link, Tooltip, Typography } from '@mui/material';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';

export default function PageHeader({
  title,
  subtitle,
  breadcrumbs,
  actions,
  backTo,
  backLabel = 'Back',
  titleAdornment,
  leading,
  stick = true,
}) {
  const sentinel = useRef(null);
  const head = useRef(null);
  const whole = useRef(0); // the height of the whole head with the space below it
  const [condensed, setCondensed] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!stick) {
      setCondensed(false);
      return undefined;
    }
    const node = sentinel.current;
    if (!node || typeof IntersectionObserver === 'undefined') return undefined;
    // A batch can hold several entries (a jump as the page opens): the last one says where the sentinel is now.
    const io = new IntersectionObserver((entries) => setCondensed(!entries[entries.length - 1].isIntersecting), {
      rootMargin: '-12px 0px 0px 0px',
    });
    io.observe(node);
    return () => io.disconnect();
  }, [stick]);

  // Condensed, the head is lower. Its margin gives that back, so the page keeps its height (Phase 1.58): else everything below
  // it jumps up, and a page that ends just there jumps back, grows its head again, and flickers without an end.
  const keepHeight = () => {
    const node = head.current;
    const height = () => node.getBoundingClientRect().height;
    if (node.dataset.condensed === 'true') {
      // More than enough while it's measured: a page that is too short even for a moment has jumped back already.
      node.style.marginBottom = `${whole.current}px`;
      node.style.marginBottom = `${whole.current - height()}px`;
    } else {
      node.style.marginBottom = '';
      whole.current = height() + parseFloat(getComputedStyle(node).marginBottom);
    }
  };
  useLayoutEffect(() => {
    if (whole.current) keepHeight();
  }, [condensed]);
  // A layout effect, so it ends together with the head: a page that goes, or that is hidden while the next one's code loads, has
  // lost its head when the browser measures again, before the paint. An ordinary effect ends after it.
  useLayoutEffect(() => {
    if (typeof ResizeObserver === 'undefined') return undefined;
    const keeper = new ResizeObserver(keepHeight); // its first call measures the whole head, then each step of its change
    keeper.observe(head.current, { box: 'border-box' });
    return () => keeper.disconnect();
  }, []);

  return (
    <>
      <div aria-hidden="true" className="mst-page-sentinel" ref={sentinel} />
      <header
        className="mst-page-head"
        data-condensed={condensed ? 'true' : 'false'}
        data-enter=""
        data-stick={stick ? 'true' : 'false'}
        ref={head}
      >
        {backTo ? (
          <Tooltip title={backLabel}>
            <IconButton aria-label={backLabel} className="mst-page-back" onClick={() => navigate(backTo)}>
              <ArrowBackRounded />
            </IconButton>
          </Tooltip>
        ) : null}
        {leading ? <span className="mst-page-head-leading">{leading}</span> : null}
        <div className="mst-page-head-text">
          {breadcrumbs?.length ? (
            <Breadcrumbs aria-label="Breadcrumb" className="mst-page-head-crumbs">
              {breadcrumbs.map((crumb, i) =>
                crumb.to && i < breadcrumbs.length - 1 ? (
                  <Link color="inherit" component={RouterLink} key={crumb.label} to={crumb.to} underline="hover">
                    {crumb.label}
                  </Link>
                ) : (
                  <Typography
                    aria-current={i === breadcrumbs.length - 1 ? 'page' : undefined}
                    color="text.secondary"
                    component="span"
                    fontSize={14}
                    key={crumb.label}
                  >
                    {crumb.label}
                  </Typography>
                )
              )}
            </Breadcrumbs>
          ) : null}
          <div className="mst-page-head-row">
            <Typography className="mst-page-head-title" component="h1" noWrap={condensed} variant="h1">
              {title}
            </Typography>
            {titleAdornment ? <span className="mst-page-head-adorn">{titleAdornment}</span> : null}
          </div>
          {subtitle ? <p className="mst-page-head-sub">{subtitle}</p> : null}
        </div>
        {actions ? <div className="mst-page-head-actions">{actions}</div> : null}
      </header>
    </>
  );
}
