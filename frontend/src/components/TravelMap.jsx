import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { CloudRain, Layers, Thermometer, Wind, X } from 'lucide-react';

const LEG_COLORS = {
  WALK: { color: '#D97706', dashArray: '6, 8', weight: 4 },
  METRO: { color: '#21865B', weight: 6 },
  RAIL: { color: '#0284C7', weight: 6 },
  BUS: { color: '#7C3AED', weight: 5 },
  ROAD: { color: '#21865B', weight: 5 },
};

function tempColor(tempC) {
  if (tempC === null || tempC === undefined) return '#64748B';
  if (tempC >= 36) return '#DC2626';
  if (tempC >= 30) return '#EA580C';
  if (tempC >= 20) return '#16A34A';
  return '#0284C7';
}

export function TravelMap({
  journey,
  selectedRoute,
  gpsCoords,
  onSelectSegment,
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const layersGroupRef = useRef(null);
  const rainTileLayerRef = useRef(null);

  const [overlays, setOverlays] = useState({
    weather: true,
    rainfall: false,
    temperature: false,
  });
  const [selectedInfo, setSelectedInfo] = useState(null);
  const [rainRadarPath, setRainRadarPath] = useState('');

  // Fetch latest live RainViewer radar timestamp path cleanly when rainfall overlay is enabled
  useEffect(() => {
    if (!overlays.rainfall || rainRadarPath) return;
    fetch('https://api.rainviewer.com/public/weather-maps.json')
      .then((r) => r.json())
      .then((data) => {
        const latest = data?.radar?.past?.[data.radar.past.length - 1]?.path;
        if (latest) setRainRadarPath(latest);
      })
      .catch(() => {});
  }, [overlays.rainfall, rainRadarPath]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [17.385, 78.4867],
      zoom: 11,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    layersGroupRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Sync RainViewer tile overlay
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (rainTileLayerRef.current) {
      map.removeLayer(rainTileLayerRef.current);
      rainTileLayerRef.current = null;
    }

    if (overlays.rainfall && rainRadarPath) {
      const layer = L.tileLayer(
        `https://tilecache.rainviewer.com${rainRadarPath}/256/{z}/{x}/{y}/2/1_1.png`,
        {
          opacity: 0.45,
          zIndex: 5,
          attribution: 'Radar: RainViewer',
        }
      );
      layer.addTo(map);
      rainTileLayerRef.current = layer;
    }
  }, [overlays.rainfall, rainRadarPath]);

  // Render route polylines, transit stations, GPS pin, and Weather/Rain/Temp/AQI overlays
  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = layersGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const boundsPts = [];

    if (gpsCoords?.lat && gpsCoords?.lon) {
      const gpsMarker = L.circleMarker([gpsCoords.lat, gpsCoords.lon], {
        radius: 8,
        color: '#FFFFFF',
        weight: 2.5,
        fillColor: '#2563EB',
        fillOpacity: 1,
      });
      gpsMarker.on('click', () =>
        setSelectedInfo({
          title: 'Your Current GPS Position',
          subtitle: `${gpsCoords.lat.toFixed(4)}, ${gpsCoords.lon.toFixed(4)}`,
          detail: 'Live browser location used for Travel Mode.',
        })
      );
      gpsMarker.addTo(group);
      boundsPts.push([gpsCoords.lat, gpsCoords.lon]);
    }

    if (!journey) return;

    const route = selectedRoute || journey.primary_route;

    // 1. Draw leg-by-leg color-coded polylines
    if (route?.legs?.length) {
      route.legs.forEach((leg) => {
        if (!leg.coordinates?.length) return;
        const style = LEG_COLORS[leg.mode] || LEG_COLORS.ROAD;
        const poly = L.polyline(leg.coordinates, {
          color: journey.transport_mode === 'cycling' && leg.mode === 'ROAD' ? '#0D9488' : style.color,
          weight: style.weight,
          dashArray: style.dashArray,
          opacity: 0.9,
        });
        poly.addTo(group);
        leg.coordinates.forEach((pt) => boundsPts.push(pt));
      });
    } else if (route?.coordinates?.length) {
      L.polyline(route.coordinates, {
        color: '#21865B',
        weight: 5,
        opacity: 0.9,
      }).addTo(group);
      route.coordinates.forEach((pt) => boundsPts.push(pt));
    }

    // 2. Origin & Destination pins
    if (journey.origin) {
      const m = L.circleMarker([journey.origin.latitude, journey.origin.longitude], {
        radius: 10,
        color: '#FFFFFF',
        weight: 3,
        fillColor: '#21865B',
        fillOpacity: 1,
      });
      m.on('click', () =>
        setSelectedInfo({
          title: `Origin: ${journey.origin.name}`,
          subtitle: `${journey.origin.state || ''} ${journey.origin.country || ''}`.trim(),
          detail: 'Journey starting location.',
        })
      );
      m.addTo(group);
      boundsPts.push([journey.origin.latitude, journey.origin.longitude]);
    }

    if (journey.destination) {
      const m = L.circleMarker([journey.destination.latitude, journey.destination.longitude], {
        radius: 10,
        color: '#FFFFFF',
        weight: 3,
        fillColor: '#DC2626',
        fillOpacity: 1,
      });
      m.on('click', () =>
        setSelectedInfo({
          title: `Destination: ${journey.destination.name}`,
          subtitle: `${journey.destination.state || ''} ${journey.destination.country || ''}`.trim(),
          detail: 'Journey destination.',
        })
      );
      m.addTo(group);
      boundsPts.push([journey.destination.latitude, journey.destination.longitude]);
    }

    // 3. Mapped Public Transit Stops (Metro / Bus / Rail)
    const allStops = [
      ...(journey.transit_stops_origin || []),
      ...(journey.transit_stops_destination || []),
    ];
    allStops.forEach((stop) => {
      const stopColor =
        stop.stop_type === 'metro'
          ? '#21865B'
          : stop.stop_type === 'rail'
          ? '#0284C7'
          : '#7C3AED';
      const marker = L.circleMarker([stop.latitude, stop.longitude], {
        radius: 6,
        color: '#FFFFFF',
        weight: 2,
        fillColor: stopColor,
        fillOpacity: 0.92,
      });
      marker.on('click', () =>
        setSelectedInfo({
          title: `${stop.name} (${stop.stop_type.toUpperCase()})`,
          subtitle: `${stop.distance_from_point_m ?? '--'} m from anchor • ${stop.source}`,
          detail: 'Mapped OpenStreetMap transit station/stop.',
        })
      );
      marker.addTo(group);
    });

    // 4. Segment Markers: Weather Warning, AQI Hotspots, and Interactive Overlays
    (journey.segments || []).forEach((seg) => {
      if (overlays.rainfall && (seg.rain_probability ?? 0) >= 20) {
        L.circle([seg.latitude, seg.longitude], {
          radius: 9000,
          color: '#0284C7',
          weight: 1,
          fillColor: '#38BDF8',
          fillOpacity: Math.min(0.45, (seg.rain_probability || 20) / 200),
        }).addTo(group);
      }

      if (overlays.temperature) {
        const tc = tempColor(seg.temperature_c);
        L.circle([seg.latitude, seg.longitude], {
          radius: 7500,
          color: tc,
          weight: 1.5,
          fillColor: tc,
          fillOpacity: 0.25,
        }).addTo(group);
      }

      const badgeColor =
        seg.is_pollution_hotspot || seg.hazard_level === 'SEVERE' || seg.hazard_level === 'HIGH'
          ? '#DC2626'
          : seg.hazard_level === 'MODERATE'
          ? '#D97706'
          : '#21865B';

      const segHtml = overlays.temperature
        ? `${seg.temperature_c ?? '--'}°C`
        : overlays.rainfall
        ? `${seg.rain_probability ?? 0}%`
        : `${seg.location_name.slice(0, 12)} • ${seg.temperature_c ?? '--'}°`;

      if (overlays.weather || overlays.temperature || overlays.rainfall || seg.hazard_level !== 'LOW' || seg.is_pollution_hotspot) {
        const icon = L.divIcon({
          className: 'wg-route-pill',
          html: `<div style="background:rgba(255,255,255,0.95);color:#183A30;border:2px solid ${badgeColor};border-radius:9999px;padding:2px 8px;font-size:11px;font-weight:800;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.18);">${segHtml}</div>`,
          iconSize: [10, 10],
          iconAnchor: [5, 5],
        });
        const segMarker = L.marker([seg.latitude, seg.longitude], { icon });
        segMarker.on('click', () => {
          setSelectedInfo({
            title: `${seg.location_name} (km ${seg.distance_from_start_km})`,
            subtitle: `${seg.condition_text} • ${seg.temperature_c ?? '--'}°C • Rain ${seg.rain_probability ?? 0}% • Wind ${seg.wind_speed_kmh ?? '--'} km/h`,
            detail: seg.aqi_available
              ? `AQI: ${seg.aqi} (${seg.aqi_category}) • PM2.5: ${seg.pm2_5 ?? '--'} µg/m³ • ${seg.hazard_level} Weather Hazard`
              : `AQI unavailable • ${seg.hazard_level} Weather Hazard`,
            segment: seg,
          });
          if (onSelectSegment) onSelectSegment(seg);
        });
        segMarker.addTo(group);
      }
    });

    if (boundsPts.length >= 2) {
      map.fitBounds(L.latLngBounds(boundsPts), { padding: [36, 36] });
    }
  }, [journey, selectedRoute, gpsCoords, overlays, onSelectSegment]);

  return (
    <div className="relative w-full h-[460px] sm:h-[540px] lg:h-[650px] rounded-3xl overflow-hidden border border-[#DCE9DF] shadow-elevated bg-[#EAF5FC]">
      {/* Map Overlay Layer Toggles */}
      <div className="absolute top-3 right-3 z-[400] flex flex-wrap items-center gap-1.5 bg-white/95 backdrop-blur-md p-1.5 rounded-2xl border border-[#DCE9DF] shadow-sm text-xs">
        <span className="px-2 font-bold text-[#53675D] inline-flex items-center gap-1">
          <Layers className="w-3.5 h-3.5 text-[#21865B]" /> Layers:
        </span>
        <button
          type="button"
          onClick={() => setOverlays((o) => ({ ...o, weather: !o.weather }))}
          className={`px-2.5 py-1 rounded-xl font-bold inline-flex items-center gap-1 ${
            overlays.weather ? 'bg-[#21865B] text-white' : 'bg-[#F5FAF6] text-[#30483C]'
          }`}
        >
          <Wind className="w-3.5 h-3.5" /> Weather
        </button>
        <button
          type="button"
          onClick={() => setOverlays((o) => ({ ...o, rainfall: !o.rainfall }))}
          className={`px-2.5 py-1 rounded-xl font-bold inline-flex items-center gap-1 ${
            overlays.rainfall ? 'bg-[#0284C7] text-white' : 'bg-[#F5FAF6] text-[#30483C]'
          }`}
        >
          <CloudRain className="w-3.5 h-3.5" /> Rainfall
        </button>
        <button
          type="button"
          onClick={() => setOverlays((o) => ({ ...o, temperature: !o.temperature }))}
          className={`px-2.5 py-1 rounded-xl font-bold inline-flex items-center gap-1 ${
            overlays.temperature ? 'bg-amber-600 text-white' : 'bg-[#F5FAF6] text-[#30483C]'
          }`}
        >
          <Thermometer className="w-3.5 h-3.5" /> Temp
        </button>
      </div>

      {/* Legend */}
      <div className="hidden sm:flex absolute bottom-3 left-3 z-[400] items-center gap-3 bg-white/92 backdrop-blur-md px-3 py-1.5 rounded-xl border border-[#DCE9DF] text-[10px] font-bold text-[#183A30]">
        <span className="flex items-center gap-1"><span className="w-3 h-1 bg-[#21865B] rounded" /> Metro / Drive</span>
        <span className="flex items-center gap-1"><span className="w-3 h-1 bg-[#0284C7] rounded" /> Rail / Transit</span>
        <span className="flex items-center gap-1"><span className="w-3 h-1 bg-[#7C3AED] rounded" /> Bus</span>
        <span className="flex items-center gap-1"><span className="w-3 h-1 bg-[#D97706] rounded" /> Walk</span>
      </div>

      {/* Interactive Selected Marker / Station Info Card */}
      {selectedInfo && (
        <div className="absolute bottom-4 right-3 z-[400] max-w-xs w-[calc(100%-1.5rem)] rounded-2xl bg-white/95 backdrop-blur-md border border-[#21865B]/40 p-3.5 shadow-elevated text-xs space-y-1">
          <div className="flex items-start justify-between gap-2">
            <p className="font-display font-bold text-sm text-[#183A30]">{selectedInfo.title}</p>
            <button
              type="button"
              onClick={() => setSelectedInfo(null)}
              aria-label="Close marker info"
              className="text-[#53675D] hover:text-[#183A30]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="font-semibold text-[#21865B]">{selectedInfo.subtitle}</p>
          <p className="text-[#30483C]">{selectedInfo.detail}</p>
        </div>
      )}

      <div ref={mapContainerRef} className="w-full h-full" />
    </div>
  );
}
