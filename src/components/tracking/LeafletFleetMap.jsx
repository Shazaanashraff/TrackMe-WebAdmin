import { useEffect, useRef } from 'react';
import { MapContainer, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import { glideMarker } from '@/lib/marker-glide';

const DEFAULT_CENTER = [7.8731, 80.7718];
const SRI_LANKA_BOUNDS = [[5.7, 79.4], [10, 82.1]];

function Markers({ plotted, selectedVehicleId, onSelect, iconFor }) {
  const map = useMap();
  // vehicleId -> { marker, cancel }. Kept across renders so a new GPS fix moves
  // the existing marker instead of removing and redrawing every van.
  const markersRef = useRef(new globalThis.Map());
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    const live = markersRef.current;
    const seen = new Set();
    plotted.forEach(({ record, point }) => {
      seen.add(record.vehicleId);
      const selected = record.vehicleId === selectedVehicleId;
      const { url, size } = iconFor(record, selected);
      const icon = L.icon({ iconUrl: url, iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
      const existing = live.get(record.vehicleId);
      if (!existing) {
        const marker = L.marker([point.lat, point.lng], {
          icon,
          title: record.vehicle?.vehicleName || record.vehicleId,
          zIndexOffset: selected ? 1000 : 0,
          keyboard: true,
        }).addTo(map);
        marker.on('click', () => onSelectRef.current(record.vehicleId));
        live.set(record.vehicleId, { marker, cancel: () => {} });
        return;
      }
      existing.marker.setIcon(icon);
      existing.marker.setZIndexOffset(selected ? 1000 : 0);
      existing.cancel();
      existing.cancel = glideMarker({
        getPosition: () => {
          const ll = existing.marker.getLatLng();
          return { lat: ll.lat, lng: ll.lng };
        },
        setPosition: (p) => existing.marker.setLatLng([p.lat, p.lng]),
        to: point,
      });
    });
    live.forEach((entry, id) => {
      if (seen.has(id)) return;
      entry.cancel();
      entry.marker.remove();
      live.delete(id);
    });
  }, [iconFor, map, plotted, selectedVehicleId]);

  useEffect(() => () => {
    markersRef.current.forEach((entry) => { entry.cancel(); entry.marker.remove(); });
    markersRef.current.clear();
  }, []);

  return null;
}

function Viewport({ selectedVehicleId, selectedPoint, fleetPoints }) {
  const map = useMap();
  const framedRef = useRef('');
  const followRef = useRef(true);

  useEffect(() => {
    const stopFollowing = () => { followRef.current = false; };
    map.on('dragstart', stopFollowing);
    map.on('zoomstart', stopFollowing);
    return () => {
      map.off('dragstart', stopFollowing);
      map.off('zoomstart', stopFollowing);
    };
  }, [map]);

  useEffect(() => {
    const frameKey = selectedPoint ? `v:${selectedVehicleId}` : `fleet:${fleetPoints.length > 0}`;
    if (framedRef.current !== frameKey) {
      // First view of this vehicle (or of the fleet): frame it once.
      if (selectedPoint) {
        map.setView([selectedPoint.lat, selectedPoint.lng], 15, { animate: false });
      } else if (fleetPoints.length > 1) {
        map.fitBounds(fleetPoints.map((p) => [p.lat, p.lng]), { padding: [40, 40], animate: false });
      } else if (fleetPoints.length === 1) {
        map.setView([fleetPoints[0].lat, fleetPoints[0].lng], 13, { animate: false });
      } else {
        return;
      }
      framedRef.current = frameKey;
      followRef.current = true;
      return;
    }
    // After that, only keep the followed van in view, and never fight the user.
    if (selectedPoint && followRef.current && !map.getBounds().pad(-0.15).contains([selectedPoint.lat, selectedPoint.lng])) {
      map.panTo([selectedPoint.lat, selectedPoint.lng]);
      followRef.current = true;
    }
  }, [fleetPoints, map, selectedPoint, selectedVehicleId]);

  return null;
}

// The same live fleet map drawn on OpenStreetMap with Leaflet. Used when the
// Google Maps key is missing or refused, so managers still see their vans.
export function LeafletFleetMap({ plotted, fleetPoints, selectedVehicleId, selectedPoint, onSelect, iconFor }) {
  return (
    <MapContainer
      center={selectedPoint ? [selectedPoint.lat, selectedPoint.lng] : DEFAULT_CENTER}
      zoom={selectedPoint ? 15 : 8}
      minZoom={6}
      maxBounds={SRI_LANKA_BOUNDS}
      maxBoundsViscosity={1}
      zoomControl={false}
      className="h-full min-h-[260px] sm:min-h-[420px] w-full"
      data-testid="leaflet-fleet-map"
    >
      <TileLayer
        attribution="&copy; OpenStreetMap contributors"
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Viewport selectedVehicleId={selectedVehicleId} selectedPoint={selectedPoint} fleetPoints={fleetPoints} />
      <Markers plotted={plotted} selectedVehicleId={selectedVehicleId} onSelect={onSelect} iconFor={iconFor} />
    </MapContainer>
  );
}
