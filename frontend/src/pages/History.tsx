import { parseSafeDate } from "@/lib/utils"
import { useState, useEffect, useMemo } from 'react'
import { FileText, Download, Clock, ChevronDown, Trash2, AlertCircle, ChevronLeft, ChevronRight, FolderOpen } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { toast } from 'react-hot-toast'

export function History() {
  const [historyList, setHistoryList] = useState<any[]>([])
  const [taskToDelete, setTaskToDelete] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  
  // 批量删除相关状态
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [isBatchDeleting, setIsBatchDeleting] = useState(false)
  const [showBatchDeleteModal, setShowBatchDeleteModal] = useState(false)
  
  // 分页状态
  const [currentPage, setCurrentPage] = useState(1)
  const pageSize = 10

  const fetchHistory = async () => {
    try {
      const res = await api.get('/tasks/?limit=10000')
      setHistoryList(res.data)
    } catch (error) {
      console.error('Failed to fetch history tasks:', error)
    }
  }

  useEffect(() => {
    fetchHistory()
  }, [])

  // 计算分页数据
  const currentTableData = useMemo(() => {
    const firstPageIndex = (currentPage - 1) * pageSize
    const lastPageIndex = firstPageIndex + pageSize
    return historyList.slice(firstPageIndex, lastPageIndex)
  }, [currentPage, historyList])

  const totalPages = Math.ceil(historyList.length / pageSize)

  const handlePageChange = (page: number) => {
    setCurrentPage(page)
    setSelectedIds(new Set()) // 翻页时清空选择
    // 切换页面时滚动到页面顶部
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // 全选/反选逻辑
  const isAllSelected = currentTableData.length > 0 && 
    currentTableData.every(task => selectedIds.has(task.id));

  const toggleSelectAll = () => {
    if (isAllSelected) {
      // 取消当前页的所有选中
      const newSet = new Set(selectedIds);
      currentTableData.forEach(task => newSet.delete(task.id));
      setSelectedIds(newSet);
    } else {
      // 选中当前页的所有任务
      const newSet = new Set(selectedIds);
      currentTableData.forEach(task => newSet.add(task.id));
      setSelectedIds(newSet);
    }
  }

  const toggleSelect = (id: number) => {
    const newSet = new Set(selectedIds)
    if (newSet.has(id)) {
      newSet.delete(id)
    } else {
      newSet.add(id)
    }
    setSelectedIds(newSet)
  }

  const confirmDelete = (id: string) => {
    setTaskToDelete(id)
  }

  const handleDelete = async () => {
    if (taskToDelete && !isDeleting) {
      setIsDeleting(true)
      try {
        await api.delete(`/tasks/${taskToDelete}`)
        setHistoryList(historyList.filter(task => task.id.toString() !== taskToDelete.toString()))
        toast.success('删除成功')
        setTaskToDelete(null)
      } catch (error: any) {
        console.error('Failed to delete task:', error)
        toast.error(error.response?.data?.detail || '删除失败，请重试')
      } finally {
        setIsDeleting(false)
      }
    }
  }

  const handleBatchDelete = async () => {
    if (selectedIds.size === 0 || isBatchDeleting) return;
    setIsBatchDeleting(true);
    try {
      await api.post('/tasks/batch-delete', { task_ids: Array.from(selectedIds) });
      toast.success(`成功删除 ${selectedIds.size} 个任务`);
      setSelectedIds(new Set());
      setShowBatchDeleteModal(false);
      fetchHistory(); // 重新拉取最新列表
    } catch (error: any) {
      console.error('Failed to batch delete tasks:', error);
      toast.error(error.response?.data?.detail || '批量删除失败，请重试');
    } finally {
      setIsBatchDeleting(false);
    }
  };

  const handleDownload = async (taskId: string, type: 'srt' | 'transcript' | 'transcript_translated' | 'article') => {
    try {
      const res = await api.get(`/tasks/${taskId}/download/${type}`, {
        responseType: 'blob' // 必须声明以 Blob 格式接收文件
      })
      
      // 创建一个临时 a 标签触发下载
      const url = window.URL.createObjectURL(new Blob([res.data]))
      const link = document.createElement('a')
      link.href = url
      // 尝试从 header 中提取文件名，如果提取不到就用默认名
      const typeNameMap: Record<string, string> = {
        'srt': 'SRT字幕',
        'transcript': '原文逐字稿',
        'transcript_translated': '翻译逐字稿',
        'article': '结构化文章'
      }
      let filename = `MARKIO-${String(taskId).padStart(6, '0')}_${typeNameMap[type] || type}.${type === 'srt' ? 'srt' : 'md'}`
      const disposition = res.headers['content-disposition']
      if (disposition) {
        // 优先匹配 filename*=utf-8''xxxx
        const utf8FilenameMatch = disposition.match(/filename\*=utf-8''([^;]+)/i)
        if (utf8FilenameMatch && utf8FilenameMatch[1]) {
          filename = decodeURIComponent(utf8FilenameMatch[1])
        } else {
          // fallback 匹配 filename="xxxx"
          const filenameMatch = disposition.match(/filename="?([^";]+)"?/i)
          if (filenameMatch && filenameMatch[1]) {
            filename = decodeURIComponent(filenameMatch[1])
          }
        }
      }
      
      link.setAttribute('download', filename)
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
    } catch (error) {
      console.error('Download failed:', error)
      toast.error('文件下载失败，可能已被手动删除。')
    }
  }

  const handleReveal = async (taskId: string) => {
    try {
      await api.post(`/tasks/${taskId}/reveal`)
    } catch (error: any) {
      toast.error(error.response?.data?.detail || '无法打开文件夹')
    }
  }

  const formatDuration = (seconds?: number | null) => {
    if (!seconds) return '-'
    const m = Math.floor(seconds / 60)
    const s = Math.round(seconds % 60)
    return `${m}:${String(s).padStart(2, '0')}`
  }

  const cancelDelete = () => {
    setTaskToDelete(null)
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-12">
      <header className="flex justify-between items-end space-y-3">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">历史任务</h1>
          <p className="text-muted-foreground text-sm">查看过去萃取的所有记录。文件都保存在本机，可直接打开所在文件夹。</p>
        </div>
        <Button 
          variant="outline" 
          onClick={() => setShowBatchDeleteModal(true)}
          disabled={selectedIds.size === 0}
          className={selectedIds.size > 0 ? "border-transparent bg-red-500 hover:bg-red-600 text-white hover:text-white" : ""}
        >
          <Trash2 size={16} className="mr-2" />
          批量删除 {selectedIds.size > 0 ? `(${selectedIds.size})` : ''}
        </Button>
      </header>

      <div className="rounded-sm border border-border bg-background w-full overflow-visible">
        <div className="w-full overflow-visible">
          <div className="min-w-[800px]">
            <table className="w-full text-sm text-center">
            <thead className="bg-muted/50 text-xs uppercase font-mono text-muted-foreground border-b border-border">
              <tr>
                <th className="px-6 py-4 font-medium text-center whitespace-nowrap w-12">
                  <input 
                    type="checkbox" 
                    checked={isAllSelected}
                    onChange={toggleSelectAll}
                    className="rounded border-gray-300 text-brand focus:ring-brand accent-brand cursor-pointer"
                  />
                </th>
                <th className="px-6 py-4 font-medium text-center whitespace-nowrap">任务 ID</th>
                <th className="px-6 py-4 font-medium text-center whitespace-nowrap">项目名称</th>
                <th className="px-6 py-4 font-medium text-center whitespace-nowrap">时间</th>
                <th className="px-6 py-4 font-medium text-center whitespace-nowrap">时长</th>
                <th className="px-6 py-4 font-medium text-center whitespace-nowrap">状态</th>
                <th className="px-6 py-4 font-medium text-center whitespace-nowrap">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {currentTableData.map((task) => (
                <tr key={task.id} className="hover:bg-muted/30 transition-colors">
                  <td className="px-6 py-4 text-center whitespace-nowrap">
                    <input 
                      type="checkbox" 
                      checked={selectedIds.has(task.id)}
                      onChange={() => toggleSelect(task.id)}
                      className="rounded border-gray-300 text-brand focus:ring-brand accent-brand cursor-pointer"
                    />
                  </td>
                  <td className="px-6 py-4 font-mono font-medium text-brand text-center whitespace-nowrap">
                    MARKIO-{task.id.toString().padStart(6, '0')}
                  </td>
                  <td className="px-6 py-4 font-medium text-center whitespace-nowrap">
                    <div className="flex items-center justify-center gap-2">
                      <FileText size={14} className="text-muted-foreground shrink-0" />
                      <span className="truncate max-w-[200px]" title={task.project_name || task.source_url || '未命名项目'}>
                        {task.project_name || task.source_url || '未命名项目'}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-muted-foreground text-center whitespace-nowrap">
                    <div className="flex items-center justify-center gap-2">
                      <Clock size={14} className="shrink-0" />
                      {parseSafeDate(task.created_at).toLocaleString('zh-CN', {
                        year: 'numeric', month: '2-digit', day: '2-digit', 
                        hour: '2-digit', minute: '2-digit'
                      })}
                    </div>
                  </td>
                  <td className="px-6 py-4 font-mono text-center whitespace-nowrap">
                    {formatDuration(task.duration_seconds)}
                  </td>
                  <td className="px-6 py-4 text-center whitespace-nowrap">
                    <span title={task.status === 'failed' ? task.error_message || '' : ''} className={`px-2.5 py-1 text-xs rounded-sm font-medium uppercase tracking-wider inline-block border ${
                      task.status === 'completed' 
                        ? 'border-green-500 text-green-600 bg-transparent dark:border-transparent dark:bg-[#00503E]/30 dark:text-green-400' 
                        : task.status === 'failed'
                        ? 'border-red-500 text-red-500 bg-transparent dark:border-transparent dark:bg-red-500/20 dark:text-red-400'
                        : 'border-amber-500 text-amber-600 bg-transparent dark:border-transparent dark:bg-amber-500/20 dark:text-amber-400'
                    }`}>
                      {task.status === 'completed' ? '成功' : task.status === 'failed' ? '失败' : '处理中'}
                    </span>
                    {task.status === 'failed' && task.error_message && (
                      <p className="mt-1.5 mx-auto max-w-[240px] text-xs text-red-500 dark:text-red-400 whitespace-normal line-clamp-2" title={task.error_message}>
                        {task.error_message}
                      </p>
                    )}
                  </td>
                  <td className="px-6 py-4 text-center whitespace-nowrap">
                    <div className="flex items-center justify-center gap-2">
                      <div className="inline-block relative group w-[90px]">
                        <Button variant="ghost" size="sm" disabled={task.status !== 'completed'} className="w-full justify-center">
                          <Download size={14} className="mr-2" /> 下载
                          {task.status === 'completed' && <ChevronDown size={14} className="ml-1 opacity-50" />}
                        </Button>
                        
                        {task.status === 'completed' && (
                          <div className="absolute right-0 top-full mt-1 w-36 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-[100]">
                            <div className="bg-background border border-border rounded-sm shadow-md py-1 flex flex-col text-left">
                              {task.options?.generate_srt && (
                                <button onClick={() => handleDownload(task.id, 'srt')} className="px-4 py-2 text-xs hover:bg-muted transition-colors text-left w-full">SRT 字幕文件</button>
                              )}
                              {task.options?.generate_transcript && (
                                <button onClick={() => handleDownload(task.id, 'transcript')} className="px-4 py-2 text-xs hover:bg-muted transition-colors text-left w-full">原文逐字稿</button>
                              )}
                              {task.options?.translation && (
                                <button onClick={() => handleDownload(task.id, 'transcript_translated')} className="px-4 py-2 text-xs hover:bg-muted transition-colors text-left w-full">翻译逐字稿</button>
                              )}
                              {task.options?.article_generation && (
                                <button onClick={() => handleDownload(task.id, 'article')} className="px-4 py-2 text-xs hover:bg-muted transition-colors text-left w-full">结构化文章</button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                      
                      <div className="w-[32px] flex justify-center">
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          className="px-2"
                          disabled={task.status !== 'completed' && task.status !== 'failed'}
                          onClick={() => handleReveal(task.id)}
                          title="打开所在文件夹"
                        >
                          <FolderOpen size={14} />
                        </Button>
                      </div>

                      <div className="w-[32px] flex justify-center">
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          className="text-red-500 hover:text-red-600 hover:bg-red-500/10 px-2"
                          onClick={() => confirmDelete(task.id)}
                          title="删除任务"
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          
          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-6 py-4 border-t border-border">
              <div className="text-sm text-muted-foreground">
                共 {historyList.length} 条记录，当前第 {currentPage} / {totalPages} 页
              </div>
              <div className="flex items-center space-x-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="h-8 w-8 p-0"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span className="sr-only">上一页</span>
                </Button>
                
                {/* 简单的页码按钮生成 */}
                <div className="flex items-center space-x-1">
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter(page => {
                      // 只显示当前页及前后的几页，或者第一页和最后一页
                      return page === 1 || page === totalPages || Math.abs(page - currentPage) <= 1
                    })
                    .map((page, i, array) => {
                      // 如果与前一个页码不连续，显示省略号
                      if (i > 0 && page - array[i - 1] > 1) {
                        return (
                          <span key={`ellipsis-${page}`} className="px-2 text-muted-foreground">...</span>
                        )
                      }
                      return (
                        <Button
                          key={page}
                          variant={currentPage === page ? "sunset" : "outline"}
                          size="sm"
                          onClick={() => handlePageChange(page)}
                          className={`h-8 w-8 p-0 ${currentPage !== page ? 'hover:bg-muted' : ''}`}
                        >
                          {page}
                        </Button>
                      )
                    })
                  }
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  className="h-8 w-8 p-0"
                >
                  <ChevronRight className="h-4 w-4" />
                  <span className="sr-only">下一页</span>
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Batch Delete Confirmation Modal */}
      {showBatchDeleteModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-background/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-background border border-border shadow-lg rounded-md w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-6">
              <div className="flex items-start gap-4">
                <div className="p-2 bg-red-500/10 text-red-500 rounded-full shrink-0">
                  <AlertCircle size={20} />
                </div>
                <div className="space-y-2">
                  <h3 className="font-semibold text-lg">确认批量删除？</h3>
                  <p className="text-sm text-muted-foreground">
                    您即将删除选中的 <span className="font-mono text-brand font-bold">{selectedIds.size}</span> 个任务，以及它们保存在本机的产物文件。此操作不可恢复。
                  </p>
                </div>
              </div>
            </div>
            <div className="px-6 py-4 bg-muted/30 border-t border-border flex justify-end gap-3">
              <Button variant="outline" onClick={() => setShowBatchDeleteModal(false)} disabled={isBatchDeleting}>
                取消
              </Button>
              <Button variant="outline" onClick={handleBatchDelete} disabled={isBatchDeleting} className="bg-red-500 hover:bg-red-600 text-white border-transparent hover:text-white">
                {isBatchDeleting ? '删除中...' : '确认删除'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Single Delete Confirmation Modal */}
      {taskToDelete && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-background/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-background border border-border shadow-lg rounded-md w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-6">
              <div className="flex items-start gap-4">
                <div className="p-2 bg-red-500/10 text-red-500 rounded-full shrink-0">
                  <AlertCircle size={20} />
                </div>
                <div className="space-y-2">
                  <h3 className="font-semibold text-lg">确认删除任务？</h3>
                  <p className="text-sm text-muted-foreground">
                    您将删除任务 <span className="font-mono text-brand">{taskToDelete}</span> 的记录，以及它保存在本机的产物文件。此操作不可恢复。
                  </p>
                </div>
              </div>
            </div>
            <div className="px-6 py-4 bg-muted/30 border-t border-border flex justify-end gap-3">
              <Button variant="outline" onClick={cancelDelete} disabled={isDeleting}>
                取消
              </Button>
              <Button variant="outline" onClick={handleDelete} disabled={isDeleting} className="bg-red-500 hover:bg-red-600 text-white border-transparent hover:text-white">
                {isDeleting ? '删除中...' : '确认删除'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
