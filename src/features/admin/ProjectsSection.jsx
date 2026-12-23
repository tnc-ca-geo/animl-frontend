import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { styled } from '../../theme/stitches.config.js';
import { selectLatestSnapshot } from './adminSlice';
import ProjectMap from './ProjectMap';
import ProjectTable from './ProjectTable';
import {
  formatPointOfContact,
  formatUseCases,
  getMissingMetadata,
  projectRowId,
} from './adminUtils.js';

const Section = styled('div', {
  background: '$loContrast',
  border: '1px solid $border',
  borderRadius: '$2',
  padding: '$4',
  marginBottom: '$4',
});

const SectionTitle = styled('h3', {
  fontSize: '$5',
  fontWeight: '$5',
  color: '$textDark',
  margin: '0 0 $3 0',
});

const matchesSearch = (project, query) =>
  [
    project.projectName,
    project.organization,
    project.country,
    project.state_province,
    formatPointOfContact(project.pointOfContact),
    formatUseCases(project.useCases),
  ].some((value) => value?.toLowerCase().includes(query));

// Owns the search / selection state shared by the Project map and table
const ProjectsSection = () => {
  const snapshot = useSelector(selectLatestSnapshot);
  const [searchQuery, setSearchQuery] = useState('');
  const [missingOnly, setMissingOnly] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  // incremented to ask the map to fly to the selected project
  const [focusRequest, setFocusRequest] = useState(0);
  const mapSectionRef = useRef(null);

  const projects = useMemo(
    () => (snapshot?.projects || []).map((p) => ({ ...p, missingMetadata: getMissingMetadata(p) })),
    [snapshot],
  );

  const visibleProjects = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return projects.filter(
      (p) => (!missingOnly || p.missingMetadata.length > 0) && (!query || matchesSearch(p, query)),
    );
  }, [projects, searchQuery, missingOnly]);

  // a selected project that's been filtered out is treated as unselected right away (so the
  // map doesn't fit around a hidden drawer), and the stale selection is then cleared
  const selectedIsVisible = visibleProjects.some((p) => p.projectId === selectedProjectId);
  const effectiveSelectedId = selectedIsVisible ? selectedProjectId : null;
  useEffect(() => {
    if (selectedProjectId && !selectedIsVisible) setSelectedProjectId(null);
  }, [selectedProjectId, selectedIsVisible]);

  const handleLocateOnMap = useCallback((projectId) => {
    setSelectedProjectId(projectId);
    setFocusRequest((n) => n + 1);
    mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, []);

  const handleShowInTable = useCallback((projectId) => {
    document
      .getElementById(projectRowId(projectId))
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, []);

  // keep the map & table mounted when filters match nothing, so their UI state persists
  if (!snapshot) return null;

  return (
    <Section>
      <SectionTitle>Projects</SectionTitle>
      <div ref={mapSectionRef}>
        <ProjectMap
          projects={visibleProjects}
          selectedProjectId={effectiveSelectedId}
          onSelectProject={setSelectedProjectId}
          focusRequest={focusRequest}
          onShowInTable={handleShowInTable}
        />
      </div>
      <ProjectTable
        projects={visibleProjects}
        totalCount={projects.length}
        snapshotDate={snapshot.snapshotDate}
        selectedProjectId={effectiveSelectedId}
        onLocateOnMap={handleLocateOnMap}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        missingOnly={missingOnly}
        onMissingOnlyChange={setMissingOnly}
      />
    </Section>
  );
};

export default ProjectsSection;
