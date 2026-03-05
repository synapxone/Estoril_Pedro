'use client';

import { useEffect, useRef, useState } from 'react';

export function useSelection() {
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const selectAllRef = useRef<HTMLInputElement>(null);

  function toggleSelect(id: number) {
    setSelectedIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function toggleSelectAll(pageIds: number[]) {
    const allSelected = pageIds.length > 0 && pageIds.every(id => selectedIds.has(id));
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (allSelected) {
        pageIds.forEach(id => next.delete(id));
      } else {
        pageIds.forEach(id => next.add(id));
      }
      return next;
    });
  }

  function clearSelection() {
    setSelectedIds(new Set());
  }

  function syncIndeterminate(pageIds: number[]) {
    const allPageSelected = pageIds.length > 0 && pageIds.every(id => selectedIds.has(id));
    const somePageSelected = pageIds.some(id => selectedIds.has(id));
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = somePageSelected && !allPageSelected;
    }
  }

  function pageSelectionState(pageIds: number[]) {
    const allPageSelected = pageIds.length > 0 && pageIds.every(id => selectedIds.has(id));
    const somePageSelected = pageIds.some(id => selectedIds.has(id));
    return { allPageSelected, somePageSelected };
  }

  return {
    selectedIds,
    setSelectedIds,
    selectAllRef,
    toggleSelect,
    toggleSelectAll,
    clearSelection,
    syncIndeterminate,
    pageSelectionState,
  };
}
