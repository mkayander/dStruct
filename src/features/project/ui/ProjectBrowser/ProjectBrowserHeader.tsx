import Backspace from "@mui/icons-material/Backspace";
import FilterList from "@mui/icons-material/FilterList";
import Search from "@mui/icons-material/Search";
import SwapVert from "@mui/icons-material/SwapVert";
import {
  Box,
  Button,
  IconButton,
  InputAdornment,
  Menu,
  MenuItem,
  Stack,
  Tooltip,
} from "@mui/material";
import React, { useState } from "react";

import { useI18nContext } from "#/shared/hooks";
import { DebouncedInput } from "#/shared/ui/molecules/DebouncedInput";

import { useProjectBrowserContext } from "./ProjectBrowserContext";
import { ProjectBrowserFilters } from "./ProjectBrowserFilters";

type ProjectBrowserHeaderProps = {
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
};

type SortOption = {
  value: "title" | "difficulty" | "date" | "category";
  label: string;
  ascLabel: string;
  descLabel: string;
};

export const ProjectBrowserHeader: React.FC<ProjectBrowserHeaderProps> = ({
  searchValue,
  onSearchChange,
  searchInputRef,
}) => {
  const { LL } = useI18nContext();
  const {
    sortBy,
    sortOrder,
    setSort,
    selectedDifficulties,
    showOnlyNew,
    showOnlyMine,
  } = useProjectBrowserContext();
  const [sortMenuAnchor, setSortMenuAnchor] = useState<null | HTMLElement>(
    null,
  );
  const [filterMenuAnchor, setFilterMenuAnchor] = useState<HTMLElement | null>(
    null,
  );
  const [filterPopoverOpen, setFilterPopoverOpen] = useState(false);

  // Create sort options with translations
  const SORT_OPTIONS: SortOption[] = [
    {
      value: "title",
      label: LL.SORT_TITLE(),
      ascLabel: LL.SORT_TITLE_ASC(),
      descLabel: LL.SORT_TITLE_DESC(),
    },
    {
      value: "difficulty",
      label: LL.SORT_DIFFICULTY(),
      ascLabel: LL.SORT_DIFFICULTY_ASC(),
      descLabel: LL.SORT_DIFFICULTY_DESC(),
    },
    {
      value: "date",
      label: LL.SORT_DATE(),
      ascLabel: LL.SORT_DATE_ASC(),
      descLabel: LL.SORT_DATE_DESC(),
    },
    {
      value: "category",
      label: LL.SORT_CATEGORY(),
      ascLabel: LL.SORT_CATEGORY_ASC(),
      descLabel: LL.SORT_CATEGORY_DESC(),
    },
  ];

  const handlePropagation = (ev: React.BaseSyntheticEvent) => {
    ev.stopPropagation();
  };

  const handleChange = (value: string) => {
    onSearchChange(value.trim());
  };

  const handleClear: React.MouseEventHandler<HTMLButtonElement> = (ev) => {
    handlePropagation(ev);
    onSearchChange("");
  };

  const handleSortMenuOpen = (ev: React.MouseEvent<HTMLElement>) => {
    handlePropagation(ev);
    setSortMenuAnchor(ev.currentTarget);
  };

  const handleSortMenuClose = () => {
    setSortMenuAnchor(null);
  };

  const handleSortSelect = (option: SortOption, order: "asc" | "desc") => {
    // Combine sortBy and order into single value like "titleAsc", "difficultyDesc"
    const orderCapitalized = order.charAt(0).toUpperCase() + order.slice(1);
    const sortValue = `${option.value}${orderCapitalized}`;
    setSort(sortValue);
    handleSortMenuClose();
  };

  const handleFilterClick = (event: React.MouseEvent<HTMLElement>) => {
    handlePropagation(event);
    if (filterPopoverOpen) {
      setFilterMenuAnchor(null);
      setFilterPopoverOpen(false);
      return;
    }

    setFilterMenuAnchor(event.currentTarget);
    setFilterPopoverOpen(true);
  };

  const handleFilterClose = () => {
    setFilterMenuAnchor(null);
    setFilterPopoverOpen(false);
  };

  const currentSortOption = SORT_OPTIONS.find((opt) => opt.value === sortBy);
  const sortLabel =
    sortOrder === "asc"
      ? currentSortOption?.ascLabel
      : currentSortOption?.descLabel;

  const hasActiveFilters =
    selectedDifficulties.length > 0 || showOnlyNew || showOnlyMine;

  return (
    <Box
      sx={{
        p: 2,
        borderBottom: 1,
        borderColor: "divider",
      }}
    >
      <Stack spacing={1.5}>
        <Stack
          direction="row"
          spacing={1}
          onClick={handlePropagation}
          sx={{
            alignItems: "center",
          }}
        >
          <Box sx={{ flex: 1 }}>
            <DebouncedInput
              inputRef={searchInputRef}
              label={LL.SEARCH_PROJECTS()}
              title={LL.SEARCH_PROJECTS()}
              name="search-project-browser"
              size="small"
              fullWidth
              value={searchValue}
              onChange={handleChange}
              onClick={handlePropagation}
              onKeyDown={handlePropagation}
              sx={{
                pointerEvents: "auto",
                "& .MuiOutlinedInput-notchedOutline": {
                  borderColor: "text.secondary",
                },
              }}
              timeout={200}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search sx={{ color: "text.secondary", fontSize: 20 }} />
                    </InputAdornment>
                  ),
                },
              }}
            />
          </Box>
          <IconButton
            title="Clear search input"
            size="small"
            onClick={handleClear}
            sx={{ pointerEvents: "auto" }}
            disabled={!searchValue}
            aria-label="Clear search"
          >
            <Backspace fontSize="small" />
          </IconButton>
        </Stack>
        <Stack
          direction="row"
          spacing={1}
          sx={{
            alignItems: "center",
            justifyContent: "flex-start",
            flexWrap: "wrap",
            rowGap: 1,
          }}
        >
          <Tooltip title={sortLabel || LL.SORT_BY()} arrow>
            <Button
              onClick={handleSortMenuOpen}
              size="small"
              variant="outlined"
              aria-label={LL.SORT_BY()}
              aria-haspopup="true"
              aria-expanded={Boolean(sortMenuAnchor)}
              sx={{
                minHeight: 44,
                gap: 0.6,
                textTransform: "none",
                border: 1,
                borderColor: "divider",
                borderRadius: 1,
              }}
            >
              <SwapVert fontSize="small" /> {currentSortOption?.label}{" "}
              {sortOrder === "asc" ? "↑" : "↓"}
            </Button>
          </Tooltip>
          <Tooltip title="Advanced filters" arrow>
            <Button
              onClick={handleFilterClick}
              size="small"
              variant="outlined"
              aria-label="Advanced filters"
              aria-haspopup="true"
              aria-expanded={filterPopoverOpen}
              sx={{
                minHeight: 44,
                gap: 0.6,
                textTransform: "none",
                border: 1,
                borderColor: hasActiveFilters ? "primary.main" : "divider",
                borderRadius: 1,
                backgroundColor: hasActiveFilters
                  ? "primary.main"
                  : "transparent",
                color: hasActiveFilters ? "primary.contrastText" : "inherit",
                "&:hover": {
                  backgroundColor: hasActiveFilters
                    ? "primary.dark"
                    : "action.hover",
                },
              }}
            >
              <FilterList fontSize="small" /> {LL.FILTER_BY_DIFFICULTY()}{" "}
              {selectedDifficulties.length > 0 &&
                "· " + selectedDifficulties.length}
            </Button>
          </Tooltip>
        </Stack>
      </Stack>
      <Menu
        anchorEl={sortMenuAnchor}
        open={Boolean(sortMenuAnchor)}
        onClose={handleSortMenuClose}
        onClick={handlePropagation}
        slotProps={{
          paper: {
            onClick: handlePropagation,
          },
        }}
      >
        {SORT_OPTIONS.map((option) => (
          <MenuItem
            key={`${option.value}-asc`}
            selected={sortBy === option.value && sortOrder === "asc"}
            onClick={() => handleSortSelect(option, "asc")}
          >
            {option.ascLabel}
          </MenuItem>
        ))}
        {SORT_OPTIONS.map((option) => (
          <MenuItem
            key={`${option.value}-desc`}
            selected={sortBy === option.value && sortOrder === "desc"}
            onClick={() => handleSortSelect(option, "desc")}
          >
            {option.descLabel}
          </MenuItem>
        ))}
      </Menu>
      <ProjectBrowserFilters
        anchorEl={filterMenuAnchor}
        open={filterPopoverOpen}
        onClose={handleFilterClose}
      />
    </Box>
  );
};
