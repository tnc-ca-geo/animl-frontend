import React, { useMemo } from 'react';
import { useTable, useSortBy } from 'react-table';
import { styled } from '../../theme/stitches.config.js';
import {
  TriangleUpIcon,
  TriangleDownIcon,
  Crosshair2Icon,
  ExclamationTriangleIcon,
  DownloadIcon,
  InfoCircledIcon,
} from '@radix-ui/react-icons';
import { StandAloneInput } from '../../components/Form.jsx';
import Button from '../../components/Button.jsx';
import IconButton from '../../components/IconButton.jsx';
import Checkbox from '../../components/Checkbox';
import { CheckboxLabel } from '../../components/CheckboxLabel';
import {
  Tooltip,
  TooltipArrow,
  TooltipContent,
  TooltipTrigger,
} from '../../components/Tooltip.jsx';
import {
  capitalize,
  downloadCsv,
  formatNumber,
  formatPointOfContact,
  formatUseCases,
  getCoordinates,
  projectRowId,
  projectUrl,
  toCsv,
} from './adminUtils.js';

const TableWrapper = styled('div', {
  overflowX: 'auto',
});

const Table = styled('table', {
  width: '100%',
  borderCollapse: 'collapse',
  fontSize: '$3',
  fontFamily: '$roboto',
});

const Th = styled('th', {
  textAlign: 'left',
  padding: '$2 $3',
  borderBottom: '2px solid $border',
  color: '$textMedium',
  fontWeight: '$4',
  fontSize: '$2',
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
  whiteSpace: 'nowrap',
  cursor: 'pointer',
  userSelect: 'none',
  '&:hover': {
    color: '$textDark',
  },
  variants: {
    sticky: {
      true: {
        position: 'sticky',
        left: 0,
        zIndex: 1,
        background: '$loContrast',
        boxShadow: '2px 0 4px -2px rgba(0,0,0,0.12)',
      },
    },
  },
});

const SortIconWrapper = styled('span', {
  display: 'inline-flex',
  verticalAlign: 'middle',
  marginLeft: '2px',
  color: '$textLight',
});

const Td = styled('td', {
  padding: '$2 $3',
  borderBottom: '1px solid $border',
  color: '$textDark',
  whiteSpace: 'nowrap',
  variants: {
    numeric: {
      true: {
        fontFamily: '$mono',
        textAlign: 'right',
      },
    },
    wrap: {
      true: {
        whiteSpace: 'normal',
        minWidth: '180px',
      },
    },
    sticky: {
      true: {
        position: 'sticky',
        left: 0,
        zIndex: 1,
        background: '$loContrast',
        boxShadow: '2px 0 4px -2px rgba(0,0,0,0.12)',
        'tr:hover &': {
          background: '$backgroundDark',
        },
      },
    },
  },
});

const Tr = styled('tr', {
  '&:hover': {
    backgroundColor: '$backgroundDark',
  },
  variants: {
    selected: {
      true: {
        backgroundColor: '$blue200',
        '& td': { backgroundColor: '$blue200' },
      },
    },
  },
});

const Toolbar = styled('div', {
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: '$3',
  marginBottom: '$3',
});

const ToolbarSpacer = styled('div', {
  flex: 1,
});

const ResultCount = styled('span', {
  fontSize: '$3',
  color: '$textMedium',
});

const ToggleItem = styled('label', {
  display: 'flex',
  alignItems: 'center',
  cursor: 'pointer',
});

const ToggleLabel = styled(CheckboxLabel, {
  fontSize: '$3',
  fontFamily: '$Roboto',
  fontWeight: '$2',
});

const EmptyStateCell = styled('td', {
  padding: '$4 $3',
  color: '$textMedium',
  fontSize: '$3',
  fontStyle: 'italic',
});

const NameCell = styled('div', {
  display: 'flex',
  alignItems: 'center',
  gap: '$1',
  svg: { flexShrink: 0 },
});

const ProjectLink = styled('a', {
  color: '$textDark',
  fontWeight: '$4',
  textDecoration: 'none',
  '&:hover': { textDecoration: 'underline', color: '$blue500' },
});

// tooltips render inside the (nowrap) table cell, so allow their text to wrap
const TooltipText = styled('div', {
  whiteSpace: 'pre-wrap',
  maxWidth: '350px',
  lineHeight: 1.4,
});

// a focusable trigger so keyboard users can open the tooltip too
const TooltipButton = styled('button', {
  display: 'inline-flex',
  alignItems: 'center',
  marginLeft: '$1',
  padding: 0,
  border: 'none',
  background: 'none',
  color: '$textMedium',
  cursor: 'help',
  borderRadius: '$1',
  '&:focus-visible': {
    outline: '2px solid $blue500',
    outlineOffset: '2px',
  },
  variants: {
    warning: {
      true: { color: '$warningBase' },
    },
  },
});

const CellTooltip = ({ label, icon, warning, children }) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <TooltipButton type="button" aria-label={label} warning={warning}>
        {icon}
      </TooltipButton>
    </TooltipTrigger>
    <TooltipContent side="right" sideOffset={5}>
      <TooltipText>{children}</TooltipText>
      <TooltipArrow />
    </TooltipContent>
  </Tooltip>
);

const CSV_COLUMNS = [
  { header: 'Project ID', value: (p) => p.projectId },
  { header: 'Project name', value: (p) => p.projectName },
  { header: 'Project URL', value: (p) => projectUrl(p.projectId) },
  { header: 'Type', value: (p) => p.type },
  { header: 'Stage', value: (p) => p.stage },
  { header: 'Organization', value: (p) => p.organization },
  { header: 'Country', value: (p) => p.country },
  { header: 'State / province', value: (p) => p.state_province },
  { header: 'Use cases', value: (p) => formatUseCases(p.useCases) },
  { header: 'Point of contact name', value: (p) => p.pointOfContact?.name },
  { header: 'Point of contact email', value: (p) => p.pointOfContact?.email },
  { header: 'Internal description', value: (p) => p.internalDescription },
  { header: 'Description', value: (p) => p.description },
  { header: 'Latitude', value: (p) => getCoordinates(p)?.[1] },
  { header: 'Longitude', value: (p) => getCoordinates(p)?.[0] },
  { header: 'Images', value: (p) => p.imageCount },
  { header: 'Images reviewed', value: (p) => p.imagesReviewed },
  { header: 'Images not reviewed', value: (p) => p.imagesNotReviewed },
  { header: 'Cameras', value: (p) => p.cameraCount },
  { header: 'Wireless cameras', value: (p) => p.wirelessCameraCount },
  { header: 'Users', value: (p) => p.userCount },
  { header: 'New images since last snapshot', value: (p) => p.imagesAddedSinceLastSnapshot },
  { header: 'Missing metadata', value: (p) => p.missingMetadata.join(', ') },
];

const numberColumn = (Header, accessor) => ({
  Header,
  accessor,
  numeric: true,
  sortDescFirst: true,
  Cell: ({ value }) => formatNumber(value),
});

const ProjectTable = ({
  projects,
  totalCount,
  snapshotDate,
  selectedProjectId,
  onLocateOnMap,
  searchQuery,
  onSearchChange,
  missingOnly,
  onMissingOnlyChange,
}) => {
  const columns = useMemo(
    () => [
      {
        Header: 'Project',
        accessor: 'projectName',
        sticky: true,
        Cell: ({ row: { original: p } }) => (
          <NameCell>
            <ProjectLink href={projectUrl(p.projectId)} target="_blank" rel="noopener noreferrer">
              {p.projectName}
            </ProjectLink>
            {p.internalDescription && (
              <CellTooltip
                label={`Internal description for ${p.projectName}`}
                icon={<InfoCircledIcon />}
              >
                {p.internalDescription}
              </CellTooltip>
            )}
            {p.missingMetadata.length > 0 && (
              <CellTooltip
                label={`${p.projectName} is missing ${p.missingMetadata.join(', ')}`}
                icon={<ExclamationTriangleIcon />}
                warning
              >
                Missing {p.missingMetadata.join(', ')}
              </CellTooltip>
            )}
            {getCoordinates(p) && (
              <IconButton
                variant="ghost"
                size="small"
                title="Locate on map"
                aria-label={`Locate ${p.projectName} on map`}
                onClick={() => onLocateOnMap(p.projectId)}
              >
                <Crosshair2Icon />
              </IconButton>
            )}
          </NameCell>
        ),
      },
      {
        Header: 'Organization',
        accessor: 'organization',
        Cell: ({ value }) => capitalize(value),
      },
      {
        Header: 'Country',
        accessor: 'country',
        Cell: ({ value }) => value || '—',
      },
      {
        Header: 'Point of contact',
        id: 'pointOfContact',
        accessor: (p) => formatPointOfContact(p.pointOfContact),
        Cell: ({ value }) => value || '—',
      },
      {
        Header: 'Use cases',
        id: 'useCases',
        accessor: (p) => formatUseCases(p.useCases),
        wrap: true,
        Cell: ({ value }) => value || '—',
      },
      {
        Header: 'Stage',
        accessor: 'stage',
        Cell: ({ value }) => capitalize(value),
      },
      numberColumn('Images', 'imageCount'),
      numberColumn('Reviewed', 'imagesReviewed'),
      numberColumn('Not Reviewed', 'imagesNotReviewed'),
      numberColumn('Cameras', 'cameraCount'),
      numberColumn('Wireless', 'wirelessCameraCount'),
      numberColumn('Users', 'userCount'),
      numberColumn('New Images', 'imagesAddedSinceLastSnapshot'),
    ],
    [onLocateOnMap],
  );

  const { getTableProps, getTableBodyProps, headerGroups, rows, prepareRow } = useTable(
    {
      columns,
      data: projects,
      // keep the user's sort when search/filters change the data
      autoResetSortBy: false,
      initialState: {
        sortBy: [{ id: 'imageCount', desc: true }],
      },
    },
    useSortBy,
  );

  const handleExport = () => {
    const date = new Date(snapshotDate).toISOString().split('T')[0];
    const csv = toCsv(
      CSV_COLUMNS,
      rows.map((row) => row.original),
    );
    downloadCsv(`animl-projects-${date}.csv`, csv);
  };

  return (
    <>
      <Toolbar>
        <StandAloneInput
          type="text"
          placeholder="Search projects, organizations, countries…"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          css={{ width: 320, height: 40, padding: '$0 $3' }}
        />
        <ToggleItem>
          <Checkbox
            checked={missingOnly}
            active={true}
            indeterminate={false}
            onChange={() => onMissingOnlyChange(!missingOnly)}
          />
          <ToggleLabel checked={missingOnly} active={true}>
            Missing metadata only
          </ToggleLabel>
        </ToggleItem>
        <ToolbarSpacer />
        <ResultCount>
          Showing {rows.length} of {totalCount} projects
        </ResultCount>
        <Button size="small" onClick={handleExport} disabled={rows.length === 0}>
          <DownloadIcon />
          Export CSV
        </Button>
      </Toolbar>
      <TableWrapper>
        <Table {...getTableProps()}>
          <thead>
            {headerGroups.map((headerGroup, hgIdx) => (
              <tr {...headerGroup.getHeaderGroupProps()} key={hgIdx}>
                {headerGroup.headers.map((column) => (
                  <Th
                    {...column.getHeaderProps(column.getSortByToggleProps())}
                    key={column.id}
                    sticky={!!column.sticky}
                  >
                    {column.render('Header')}
                    <SortIconWrapper>
                      {column.isSorted ? (
                        column.isSortedDesc ? (
                          <TriangleDownIcon />
                        ) : (
                          <TriangleUpIcon />
                        )
                      ) : null}
                    </SortIconWrapper>
                  </Th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody {...getTableBodyProps()}>
            {rows.length === 0 && (
              <tr>
                <EmptyStateCell colSpan={columns.length}>
                  No projects match the current filters and search.
                </EmptyStateCell>
              </tr>
            )}
            {rows.map((row) => {
              prepareRow(row);
              return (
                <Tr
                  {...row.getRowProps()}
                  key={row.original.projectId}
                  id={projectRowId(row.original.projectId)}
                  selected={row.original.projectId === selectedProjectId}
                >
                  {row.cells.map((cell) => (
                    <Td
                      {...cell.getCellProps()}
                      key={cell.column.id}
                      sticky={!!cell.column.sticky}
                      numeric={!!cell.column.numeric}
                      wrap={!!cell.column.wrap}
                    >
                      {cell.render('Cell')}
                    </Td>
                  ))}
                </Tr>
              );
            })}
          </tbody>
        </Table>
      </TableWrapper>
    </>
  );
};

export default ProjectTable;
