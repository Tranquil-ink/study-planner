import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { subjectKey, type Dataset, type Subject } from '../../domain/model'
import { ENTRY_LABEL, entrySubject, isPlannable, poolEntries, sortPool, type PoolEntry } from '../../domain/planning'
import './ScheduleTaskPicker.css'

interface ScheduleTaskPickerProps {
  data: Dataset
  now: string
  value: Subject & { title: string }
  onSelect: (entry: PoolEntry) => void
  onTitleChange: (title: string) => void
}

function searchText(title: string) {
  return title.trim().normalize('NFKC').toLocaleLowerCase('zh-CN')
}

export function ScheduleTaskPicker({ data, now, value, onSelect, onTitleChange }: ScheduleTaskPickerProps) {
  const inputId = useId()
  const listId = `${inputId}-list`
  const hintId = `${inputId}-hint`
  const selectedKey = subjectKey(value)
  const [originalKey] = useState(selectedKey)
  const [open, setOpen] = useState(false)
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const activeOption = useRef<HTMLLIElement>(null)

  const options = useMemo(() => {
    const categories = new Map(data.categories.map(category => [category.id, category.name]))
    const projects = new Map(data.projects.map(project => [project.id, project.title]))
    const entries = poolEntries(data).filter(entry => {
      const key = subjectKey(entrySubject(entry))
      return key === originalKey || key === selectedKey || isPlannable(entry, data)
    })
    return sortPool(entries, now).map(entry => ({
      entry,
      key: subjectKey(entrySubject(entry)) ?? entry.id,
      details: [ENTRY_LABEL[entry.kind], categories.get(entry.categoryId ?? ''), projects.get(entry.projectId ?? '')]
        .filter(Boolean).join(' · '),
      searchTitle: searchText(entry.title),
    }))
  }, [data, now, originalKey, selectedKey])

  const selection = options.find(option => option.key === selectedKey)
  const query = selection ? '' : searchText(value.title)
  const matches = options.filter(option => option.searchTitle.includes(query))
  const expanded = open && matches.length > 0
  const activeIndex = matches.findIndex(option => option.key === activeKey)

  useEffect(() => {
    if (expanded && activeIndex !== -1) activeOption.current?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex, expanded])

  function close() {
    setOpen(false)
    setActiveKey(null)
  }

  function select(entry: PoolEntry) {
    close()
    onSelect(entry)
  }

  function handleKeys(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Escape' && open) {
      event.preventDefault()
      close()
      return
    }
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && matches.length) {
      event.preventDefault()
      const direction = event.key === 'ArrowDown' ? 1 : -1
      const nextIndex = activeIndex + direction
      const index = nextIndex < 0 ? matches.length - 1 : nextIndex % matches.length
      setOpen(true)
      setActiveKey(matches[index].key)
      return
    }
    if (event.key === 'Enter' && expanded) {
      event.preventDefault()
      if (activeIndex !== -1) select(matches[activeIndex].entry)
      else setActiveKey(matches[0].key)
    }
  }

  return <div className="schedule-task-picker">
    <label htmlFor={inputId}>任务名称</label>
    <input id={inputId} role="combobox" type="text" autoComplete="off" required maxLength={200}
      aria-autocomplete="list" aria-describedby={hintId} aria-expanded={expanded}
      aria-controls={expanded ? listId : undefined}
      aria-activedescendant={expanded && activeIndex !== -1 ? `${listId}-${activeIndex}` : undefined}
      placeholder="搜索已有任务或输入名称" value={selection?.entry.title ?? value.title}
      onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onBlur={close} onKeyDown={handleKeys}
      onChange={event => {
        setOpen(true)
        setActiveKey(null)
        onTitleChange(event.target.value)
      }} />
    <p id={hintId} className="muted">{selection?.details ?? '可选择已有任务，也可直接输入独立任务名称。'}</p>
    {expanded && <ul id={listId} className="schedule-task-options" role="listbox" aria-label="匹配的任务">
      {matches.map(({ entry, key, details }, index) => <li key={key} id={`${listId}-${index}`} role="option"
        aria-selected={activeIndex === -1 ? key === selectedKey : index === activeIndex}
        ref={index === activeIndex ? activeOption : undefined}
        onMouseDown={event => event.preventDefault()} onClick={() => select(entry)}>
        <strong>{entry.title}</strong><small>{details}</small>
      </li>)}
    </ul>}
    {open && !matches.length && <p role="status" className="muted">没有匹配的已有任务。</p>}
  </div>
}
