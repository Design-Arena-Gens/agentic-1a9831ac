import { useState, useEffect } from 'react'
import { Search, Loader2, ExternalLink, FileText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Alert, AlertDescription } from '@/components/ui/alert'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

interface ResearchResult {
  title: string
  url: string
  snippet: string
  rank: string
}

interface Research {
  id: string
  query: string
  results: ResearchResult[]
  summary: string
  status: string
}

function App() {
  const [query, setQuery] = useState('')
  const [research, setResearch] = useState<Research | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [history, setHistory] = useState<Research[]>([])

  useEffect(() => {
    fetchHistory()
  }, [])

  const fetchHistory = async () => {
    try {
      const response = await fetch(`${API_URL}/api/research`)
      const data = await response.json()
      setHistory(data.research || [])
    } catch (err) {
      console.error('Failed to fetch history:', err)
    }
  }

  const startResearch = async () => {
    if (!query.trim()) return

    setLoading(true)
    setError('')
    setResearch(null)

    try {
      const response = await fetch(`${API_URL}/api/research`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: query,
          max_results: 5,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to start research')
      }

      const data = await response.json()
      pollResearch(data.id)
    } catch (err) {
      setError('Failed to start research. Please try again.')
      setLoading(false)
    }
  }

  const pollResearch = async (researchId: string) => {
    const maxAttempts = 30
    let attempts = 0

    const poll = async () => {
      try {
        const response = await fetch(`${API_URL}/api/research/${researchId}`)
        const data = await response.json()

        if (data.status === 'completed') {
          setResearch(data)
          setLoading(false)
          fetchHistory()
        } else if (attempts < maxAttempts) {
          attempts++
          setTimeout(poll, 1000)
        } else {
          setError('Research timed out. Please try again.')
          setLoading(false)
        }
      } catch (err) {
        setError('Failed to fetch research results.')
        setLoading(false)
      }
    }

    poll()
  }

  const loadHistoryItem = (item: Research) => {
    setResearch(item)
    setQuery(item.query)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-slate-900 mb-2">Research Agent</h1>
          <p className="text-slate-600">AI-powered web research assistant</p>
        </div>

        <Card className="mb-8 shadow-lg">
          <CardHeader>
            <CardTitle>Start New Research</CardTitle>
            <CardDescription>Enter a topic or question to research</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2">
              <Input
                placeholder="e.g., Latest developments in quantum computing"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && startResearch()}
                disabled={loading}
                className="flex-1"
              />
              <Button onClick={startResearch} disabled={loading || !query.trim()}>
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Researching
                  </>
                ) : (
                  <>
                    <Search className="mr-2 h-4 w-4" />
                    Research
                  </>
                )}
              </Button>
            </div>
            {error && (
              <Alert className="mt-4" variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>

        {research && (
          <Card className="mb-8 shadow-lg">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Research Results</CardTitle>
                <Badge variant="secondary">{research.results.length} sources</Badge>
              </div>
              <CardDescription className="text-base font-medium text-slate-700">
                {research.query}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="mb-6 p-4 bg-slate-50 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <FileText className="h-5 w-5 text-slate-600" />
                  <h3 className="font-semibold text-slate-900">Summary</h3>
                </div>
                <p className="text-slate-700 whitespace-pre-line">{research.summary}</p>
              </div>

              <Separator className="my-6" />

              <h3 className="font-semibold text-slate-900 mb-4">Sources</h3>
              <div className="space-y-4">
                {research.results.map((result, index) => (
                  <Card key={index} className="hover:shadow-md transition-shadow">
                    <CardContent className="pt-6">
                      <div className="flex items-start gap-3">
                        <Badge variant="outline" className="mt-1">
                          {result.rank}
                        </Badge>
                        <div className="flex-1">
                          <a
                            href={result.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-lg font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-2 mb-2"
                          >
                            {result.title}
                            <ExternalLink className="h-4 w-4" />
                          </a>
                          <p className="text-slate-600 text-sm mb-2">{result.snippet}</p>
                          <p className="text-xs text-slate-400 truncate">{result.url}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {history.length > 0 && !loading && (
          <Card className="shadow-lg">
            <CardHeader>
              <CardTitle>Research History</CardTitle>
              <CardDescription>View your previous research queries</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {history.slice().reverse().map((item) => (
                  <div
                    key={item.id}
                    onClick={() => loadHistoryItem(item)}
                    className="p-3 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-medium text-slate-900">{item.query}</p>
                      <Badge variant="secondary">{item.results.length} results</Badge>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}

export default App
