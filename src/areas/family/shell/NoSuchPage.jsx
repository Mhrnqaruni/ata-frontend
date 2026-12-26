// "We can't find this page" on the parent side (Phase 1.71): an address that never was, or another family's child.
// Area: family

import { PlacePage } from '../ui/Frame';
import { Button, Title } from '../ui/parts';

export default function NoSuchPage() {
  return (
    <PlacePage place="home">
      <Title>We can’t find this page.</Title>
      <Button to="/family" data-mst="back-home">
        Home
      </Button>
    </PlacePage>
  );
}
