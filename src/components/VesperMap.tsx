import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { Business } from '../types';
import { REGION_VIEWPORTS, STATUS_META } from '../data/businesses';

interface VesperMapProps {
  businesses: Business[];
  hoveredBusinessId?: string | null;
  regionKey?: string;
  onSelectBusiness?: (business: Business) => void;
  singleMode?: boolean;
  className?: string;
}

interface MarkerCluster {
  lat: number;
  lng: number;
  items: Business[];
}

function buildClusters(businesses: Business[], zoom: number): MarkerCluster[] {
  if (businesses.length <= 1 || zoom >= 13) {
    return businesses.map((b) => ({
      lat: b.coordinates[0],
      lng: b.coordinates[1],
      items: [b],
    }));
  }

  // Dynamic clustering radius in degrees scaled by zoom level
  const threshold = zoom <= 5 ? 2.4 : zoom <= 7 ? 0.9 : zoom <= 9 ? 0.25 : zoom <= 11 ? 0.065 : 0.025;
  const clusters: MarkerCluster[] = [];

  for (const biz of businesses) {
    const [lat, lng] = biz.coordinates;
    let matched: MarkerCluster | null = null;
    for (const c of clusters) {
      const dist = Math.hypot(c.lat - lat, c.lng - lng);
      if (dist <= threshold) {
        matched = c;
        break;
      }
    }
    if (matched) {
      matched.items.push(biz);
      const len = matched.items.length;
      matched.lat = (matched.lat * (len - 1) + lat) / len;
      matched.lng = (matched.lng * (len - 1) + lng) / len;
    } else {
      clusters.push({ lat, lng, items: [biz] });
    }
  }

  return clusters;
}

export const VesperMap: React.FC<VesperMapProps> = ({
  businesses,
  hoveredBusinessId = null,
  regionKey = 'moscow',
  onSelectBusiness,
  singleMode = false,
  className = 'h-full w-full',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const lastRegionSignatureRef = useRef<string>('');
  const onSelectRef = useRef(onSelectBusiness);
  onSelectRef.current = onSelectBusiness;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialViewport =
      singleMode && businesses[0]
        ? { center: businesses[0].coordinates, zoom: 15 }
        : REGION_VIEWPORTS[regionKey] ?? REGION_VIEWPORTS.moscow;

    const map = L.map(containerRef.current, {
      center: initialViewport.center,
      zoom: initialViewport.zoom,
      minZoom: 3,
      maxZoom: 18,
      zoomControl: !singleMode,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap &copy; CARTO',
      subdomains: 'abcd',
      maxZoom: 19,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    markersLayerRef.current = layerGroup;

    // Ensure proper tile rendering when container finishes layout transition
    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 140);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-center smoothly whenever the selected region or filtered set changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const sig = `${regionKey}|${businesses.map((b) => b.id).join(',')}`;
    if (sig === lastRegionSignatureRef.current) return;
    lastRegionSignatureRef.current = sig;

    if (singleMode && businesses[0]) {
      map.setView(businesses[0].coordinates, 15, { animate: false });
      return;
    }

    if (businesses.length === 1) {
      map.flyTo(businesses[0].coordinates, 14, { duration: 0.65 });
      return;
    }

    if (REGION_VIEWPORTS[regionKey] && regionKey !== 'all') {
      const vp = REGION_VIEWPORTS[regionKey];
      map.flyTo(vp.center, vp.zoom, { duration: 0.65 });
      return;
    }

    if (businesses.length > 1) {
      const bounds = L.latLngBounds(businesses.map((b) => b.coordinates));
      map.fitBounds(bounds, {
        padding: [48, 48],
        maxZoom: 12,
        animate: true,
        duration: 0.65,
      });
    } else {
      const fallback = REGION_VIEWPORTS.moscow;
      map.flyTo(fallback.center, fallback.zoom, { duration: 0.65 });
    }
  }, [businesses, regionKey, singleMode]);

  // Render clusters & markers + update on zoom or hover
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    const renderMarkers = () => {
      layer.clearLayers();
      const zoom = map.getZoom();
      const clusters = singleMode
        ? businesses.map((b) => ({ lat: b.coordinates[0], lng: b.coordinates[1], items: [b] }))
        : buildClusters(businesses, zoom);

      clusters.forEach((cluster) => {
        if (cluster.items.length > 1) {
          const containsHovered = cluster.items.some((b) => b.id === hoveredBusinessId);
          const size = cluster.items.length >= 10 ? 44 : 38;
          const icon = L.divIcon({
            className: '',
            iconSize: [size, size],
            iconAnchor: [size / 2, size / 2],
            html: `<div class="vesper-pin vesper-pin-cluster" style="width:${size}px;height:${size}px;${
              containsHovered
                ? 'background:rgba(59,130,246,0.95);border-color:#FFFFFF;transform:scale(1.16);box-shadow:0 0 0 10px rgba(56,189,248,0.28),0 0 24px rgba(59,130,246,0.75);'
                : ''
            }">${cluster.items.length}</div>`,
          });

          const marker = L.marker([cluster.lat, cluster.lng], {
            icon,
            zIndexOffset: containsHovered ? 900 : 100,
          });

          marker.on('click', () => {
            const bounds = L.latLngBounds(cluster.items.map((b) => b.coordinates));
            map.fitBounds(bounds, {
              padding: [64, 64],
              maxZoom: Math.min(15, zoom + 3),
              animate: true,
            });
          });

          marker.addTo(layer);
        } else {
          const biz = cluster.items[0];
          const isActive = singleMode || biz.id === hoveredBusinessId;
          const color = STATUS_META[biz.status].pinColor;
          const dotSize = isActive ? 18 : 14;

          const icon = L.divIcon({
            className: '',
            iconSize: [dotSize, dotSize],
            iconAnchor: [dotSize / 2, dotSize / 2],
            html: `<div class="vesper-pin vesper-pin-dot ${
              isActive ? 'is-active' : ''
            }" style="background:${color};"></div>`,
          });

          const marker = L.marker(biz.coordinates, {
            icon,
            zIndexOffset: isActive ? 1000 : 200,
          });

          if (!singleMode) {
            const statusLabel = STATUS_META[biz.status].label;
            const districtLine = biz.district ? `${biz.city}, ${biz.district}` : biz.city;

            const popupEl = document.createElement('div');
            popupEl.className = 'p-3.5';
            popupEl.innerHTML = `
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <span style="font-family:Manrope,sans-serif;font-weight:700;font-size:13.5px;color:#FFFFFF;line-height:1.25;">${biz.name}</span>
                <span style="font-family:'JetBrains Mono',monospace;font-size:12px;font-weight:600;color:#FBBF24;white-space:nowrap;">★ ${biz.rating.toFixed(1)}</span>
              </div>
              <div style="margin-top:4px;font-size:11.5px;color:#94A3B8;">${districtLine} · ${biz.address}</div>
              <div style="margin-top:8px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <span style="font-size:11px;font-weight:600;color:${color};">${statusLabel}</span>
                <button data-vesper-open="${biz.id}" style="background:#3B82F6;color:#FFFFFF;border:none;border-radius:8px;padding:5px 10px;font-size:11.5px;font-weight:600;cursor:pointer;">Открыть</button>
              </div>
            `;

            const openBtn = popupEl.querySelector('[data-vesper-open]');
            if (openBtn) {
              openBtn.addEventListener('click', (ev) => {
                ev.stopPropagation();
                onSelectRef.current?.(biz);
              });
            }

            marker.bindPopup(popupEl, {
              offset: [0, -6],
              closeButton: true,
            });
          }

          marker.addTo(layer);
        }
      });
    };

    renderMarkers();
    map.on('zoomend', renderMarkers);

    return () => {
      map.off('zoomend', renderMarkers);
    };
  }, [businesses, hoveredBusinessId, singleMode]);

  return (
    <div className={`relative overflow-hidden bg-[#0B0C10] ${className}`}>
      <div ref={containerRef} className="h-full w-full" />
    </div>
  );
};
