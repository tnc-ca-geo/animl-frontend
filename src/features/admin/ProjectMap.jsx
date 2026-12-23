import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import MapGL, { Layer, NavigationControl, Popup, Source } from 'react-map-gl';
import { LngLatBounds } from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { styled } from '../../theme/stitches.config.js';
import Checkbox from '../../components/Checkbox';
import { CheckboxLabel } from '../../components/CheckboxLabel';
import { MAPBOX_TOKEN } from '../../config';
import ProjectDetailsDrawer, { DRAWER_WIDTH } from './ProjectDetailsDrawer.jsx';
import { STAGE_COLORS, UNSET_STAGE_COLOR, getCoordinates } from './adminUtils.js';

const MAP_HEIGHT = 500;
const DOTS_LAYER_ID = 'admin-project-dots';

const MapContainer = styled('div', {
  position: 'relative',
  width: '100%',
  height: `${MAP_HEIGHT}px`,
  borderRadius: '$2',
  overflow: 'hidden',
  marginBottom: '$4',
});

const EmptyState = styled('p', {
  color: '$textLight',
  textAlign: 'center',
  padding: '$6 0',
  margin: 0,
});

const MapMessage = styled('div', {
  position: 'absolute',
  top: '50%',
  left: '50%',
  transform: 'translate(-50%, -50%)',
  zIndex: 1,
  padding: '$2 $3',
  borderRadius: '$2',
  backgroundColor: '$loContrast',
  color: '$textMedium',
  fontSize: '$3',
});

const ControlPanel = styled('div', {
  position: 'absolute',
  top: '$2',
  left: '$2',
  zIndex: 1,
  padding: '$2 $3',
  borderRadius: '$2',
  backgroundColor: 'rgba(255, 255, 255, 0.92)',
  boxShadow: '0 1px 4px rgba(0, 0, 0, 0.3)',
  fontFamily: '$roboto',
  fontSize: '$2',
  display: 'flex',
  flexDirection: 'column',
  gap: '$1',
});

const PanelHeading = styled('div', {
  fontWeight: '$5',
  color: '$textMedium',
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
  '&:not(:first-child)': { marginTop: '$1' },
});

const LegendItem = styled('div', {
  display: 'flex',
  alignItems: 'center',
  gap: '$2',
  color: '$textDark',
});

const LegendDot = styled('span', {
  width: '10px',
  height: '10px',
  borderRadius: '$round',
  border: '1.5px solid white',
  boxShadow: '0 0 0 1px rgba(0, 0, 0, 0.2)',
});

const ToggleItem = styled('label', {
  display: 'flex',
  alignItems: 'center',
  cursor: 'pointer',
});

const ToggleLabel = styled(CheckboxLabel, {
  fontSize: '$2',
  fontFamily: '$roboto',
  fontWeight: '$2',
});

const HoverLabel = styled('div', {
  fontFamily: '$roboto',
  fontSize: '$2',
  fontWeight: '$4',
  color: '$textDark',
});

const LEGEND = [
  { label: 'Production', color: STAGE_COLORS.production },
  { label: 'Demo', color: STAGE_COLORS.demo },
  { label: 'Not set', color: UNSET_STAGE_COLOR },
];

const getBounds = (projects) => {
  const bounds = new LngLatBounds();
  projects.forEach((p) => bounds.extend(getCoordinates(p)));
  return [
    [bounds.getWest(), bounds.getSouth()],
    [bounds.getEast(), bounds.getNorth()],
  ];
};

const FIT_OPTIONS = { padding: 60, maxZoom: 12 };

// width of the map obscured by the details drawer (capped on narrow maps)
const getDrawerOffset = (map) => Math.min(DRAWER_WIDTH, map.getContainer().clientWidth / 2);
const SINGLE_PROJECT_ZOOM = 5;

const getInitialViewState = (projects) => {
  if (projects.length === 0) return { longitude: 0, latitude: 20, zoom: 1 };
  if (projects.length === 1) {
    const [longitude, latitude] = getCoordinates(projects[0]);
    return { longitude, latitude, zoom: SINGLE_PROJECT_ZOOM };
  }
  return { bounds: getBounds(projects), fitBoundsOptions: FIT_OPTIONS };
};

const getLabelField = (showNames, showOrgs) => {
  if (showNames && showOrgs) {
    return [
      'format',
      ['get', 'projectName'],
      {},
      '\n',
      {},
      ['get', 'organization'],
      { 'font-scale': 0.85 },
    ];
  }
  return ['get', showNames ? 'projectName' : 'organization'];
};

const LabelToggle = ({ label, checked, onChange }) => (
  <ToggleItem>
    <Checkbox checked={checked} active={true} indeterminate={false} onChange={onChange} />
    <ToggleLabel checked={checked} active={true}>
      {label}
    </ToggleLabel>
  </ToggleItem>
);

const ProjectMap = ({
  projects,
  selectedProjectId,
  onSelectProject,
  focusRequest,
  onShowInTable,
}) => {
  const mapRef = useRef(null);
  const [showNames, setShowNames] = useState(false);
  const [showOrgs, setShowOrgs] = useState(false);
  const [hovered, setHovered] = useState(null);

  const locatedProjects = useMemo(() => projects.filter((p) => getCoordinates(p)), [projects]);
  const [initialViewState] = useState(() => getInitialViewState(locatedProjects));

  const geojson = useMemo(
    () => ({
      type: 'FeatureCollection',
      features: locatedProjects.map((p) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: getCoordinates(p) },
        properties: {
          projectId: p.projectId,
          projectName: p.projectName,
          organization: p.organization ?? '',
          stage: p.stage ?? '',
        },
      })),
    }),
    [locatedProjects],
  );

  const selectedProject = projects.find((p) => p.projectId === selectedProjectId) ?? null;

  // re-fit the map when the set of visible projects changes (filters / search)
  const visibleKey = useMemo(
    () =>
      locatedProjects
        .map((p) => p.projectId)
        .sort()
        .join('|'),
    [locatedProjects],
  );

  // returns false if the map isn't ready yet, so the fit can be retried on load
  const fitToVisibleProjects = useCallback(() => {
    const map = mapRef.current;
    if (!map) return false;
    if (locatedProjects.length === 0) return true;
    // keep projects clear of the details drawer while it's open
    const drawerOffset = selectedProjectId ? getDrawerOffset(map) : 0;
    if (locatedProjects.length === 1) {
      map.flyTo({
        center: getCoordinates(locatedProjects[0]),
        zoom: SINGLE_PROJECT_ZOOM,
        offset: [-drawerOffset / 2, 0],
        duration: 800,
      });
    } else {
      const pad = FIT_OPTIONS.padding;
      map.fitBounds(getBounds(locatedProjects), {
        ...FIT_OPTIONS,
        padding: { top: pad, bottom: pad, left: pad, right: pad + drawerOffset },
        // don't let the drawer padding persist into later camera movements
        retainPadding: false,
        duration: 800,
      });
    }
    return true;
  }, [locatedProjects, selectedProjectId]);

  const fittedKey = useRef(visibleKey);
  const fitIfVisibleChanged = useCallback(() => {
    if (fittedKey.current !== visibleKey && fitToVisibleProjects()) {
      fittedKey.current = visibleKey;
    }
  }, [visibleKey, fitToVisibleProjects]);

  // only re-fit when the set of visible projects changes, not on selection changes
  useEffect(fitIfVisibleChanged, [visibleKey]);

  // fly to the selected project when requested from the table ("Locate on map")
  useEffect(() => {
    if (!focusRequest || !mapRef.current) return;
    const project = locatedProjects.find((p) => p.projectId === selectedProjectId);
    if (!project) return;
    mapRef.current.flyTo({
      center: getCoordinates(project),
      zoom: Math.max(mapRef.current.getZoom(), 6),
      // keep the project visible to the left of the details drawer
      offset: [-getDrawerOffset(mapRef.current) / 2, 0],
      duration: 1000,
    });
    // only respond to new focus requests, not to selection or data changes
  }, [focusRequest]);

  const handleClick = useCallback(
    (e) => {
      const feature = e.features?.[0];
      if (!feature) {
        onSelectProject(null);
        return;
      }
      onSelectProject(feature.properties.projectId);
      // pan if the clicked project would end up hidden behind the drawer
      const map = mapRef.current;
      const width = map?.getContainer().clientWidth ?? 0;
      if (map && e.point.x > width - DRAWER_WIDTH - 20) {
        map.easeTo({
          center: feature.geometry.coordinates,
          offset: [-getDrawerOffset(map) / 2, 0],
        });
      }
    },
    [onSelectProject],
  );

  const handleMouseMove = useCallback((e) => {
    const feature = e.features?.[0];
    setHovered(
      feature
        ? { name: feature.properties.projectName, coordinates: feature.geometry.coordinates }
        : null,
    );
  }, []);

  const handleCloseDrawer = useCallback(() => onSelectProject(null), [onSelectProject]);

  if (!MAPBOX_TOKEN) {
    return <EmptyState>Map unavailable — Mapbox access token not configured.</EmptyState>;
  }

  return (
    <MapContainer>
      <MapGL
        ref={mapRef}
        initialViewState={initialViewState}
        mapboxAccessToken={MAPBOX_TOKEN}
        mapStyle="mapbox://styles/mapbox/satellite-v9"
        style={{ width: '100%', height: '100%' }}
        interactiveLayerIds={[DOTS_LAYER_ID]}
        onLoad={fitIfVisibleChanged}
        onClick={handleClick}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHovered(null)}
        cursor={hovered ? 'pointer' : 'grab'}
        reuseMaps
      >
        <NavigationControl position="bottom-left" />
        <Source id="admin-projects" type="geojson" data={geojson}>
          <Layer
            id="admin-project-selected"
            type="circle"
            filter={['==', ['get', 'projectId'], selectedProjectId ?? '']}
            paint={{
              'circle-radius': 12,
              'circle-color': 'rgba(255, 255, 255, 0.25)',
              'circle-stroke-color': '#ffffff',
              'circle-stroke-width': 3,
            }}
          />
          <Layer
            id={DOTS_LAYER_ID}
            type="circle"
            paint={{
              'circle-radius': 7,
              'circle-color': [
                'match',
                ['get', 'stage'],
                'production',
                STAGE_COLORS.production,
                'demo',
                STAGE_COLORS.demo,
                UNSET_STAGE_COLOR,
              ],
              'circle-stroke-color': '#ffffff',
              'circle-stroke-width': 2,
            }}
          />
          {(showNames || showOrgs) && (
            <Layer
              id="admin-project-labels"
              type="symbol"
              layout={{
                'text-field': getLabelField(showNames, showOrgs),
                'text-font': ['Open Sans Semibold', 'Arial Unicode MS Bold'],
                'text-size': 12,
                'text-anchor': 'top',
                'text-offset': [0, 0.9],
                'text-max-width': 12,
              }}
              paint={{
                'text-color': '#ffffff',
                'text-halo-color': 'rgba(0, 0, 0, 0.85)',
                'text-halo-width': 1.5,
              }}
            />
          )}
        </Source>
        {hovered && !selectedProject && (
          <Popup
            longitude={hovered.coordinates[0]}
            latitude={hovered.coordinates[1]}
            anchor="bottom"
            offset={10}
            closeButton={false}
            closeOnClick={false}
          >
            <HoverLabel>{hovered.name}</HoverLabel>
          </Popup>
        )}
      </MapGL>

      <ControlPanel>
        <PanelHeading>Stage</PanelHeading>
        {LEGEND.map(({ label, color }) => (
          <LegendItem key={label}>
            <LegendDot css={{ backgroundColor: color }} />
            {label}
          </LegendItem>
        ))}
        <PanelHeading>Labels</PanelHeading>
        <LabelToggle
          label="Project names"
          checked={showNames}
          onChange={() => setShowNames((v) => !v)}
        />
        <LabelToggle
          label="Organizations"
          checked={showOrgs}
          onChange={() => setShowOrgs((v) => !v)}
        />
      </ControlPanel>

      {locatedProjects.length === 0 && (
        <MapMessage>No projects with location data match the current filters.</MapMessage>
      )}

      {selectedProject && (
        <ProjectDetailsDrawer
          project={selectedProject}
          onClose={handleCloseDrawer}
          onShowInTable={onShowInTable}
        />
      )}
    </MapContainer>
  );
};

export default ProjectMap;
