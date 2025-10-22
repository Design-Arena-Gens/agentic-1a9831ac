from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import httpx
from bs4 import BeautifulSoup
from typing import List, Dict
import asyncio
import re

app = FastAPI()

# Disable CORS. Do not remove this for full-stack development.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allows all origins
    allow_credentials=True,
    allow_methods=["*"],  # Allows all methods
    allow_headers=["*"],  # Allows all headers
)

research_results_db = {}

class ResearchRequest(BaseModel):
    query: str
    max_results: int = 5

class ResearchResult(BaseModel):
    id: str
    query: str
    results: List[Dict[str, str]]
    summary: str
    status: str

async def search_web(query: str, max_results: int = 5) -> List[Dict[str, str]]:
    results = []
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            search_url = f"https://html.duckduckgo.com/html/?q={query}"
            headers = {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
            }
            
            response = await client.get(search_url, headers=headers, follow_redirects=True)
            
            if response.status_code == 200:
                soup = BeautifulSoup(response.text, 'html.parser')
                
                search_results = soup.find_all('div', class_='result')
                
                for idx, result in enumerate(search_results[:max_results]):
                    title_elem = result.find('a', class_='result__a')
                    snippet_elem = result.find('a', class_='result__snippet')
                    
                    if title_elem:
                        title = title_elem.get_text(strip=True)
                        url = title_elem.get('href', '')
                        snippet = snippet_elem.get_text(strip=True) if snippet_elem else ""
                        
                        results.append({
                            "title": title,
                            "url": url,
                            "snippet": snippet,
                            "rank": str(idx + 1)
                        })
    except Exception as e:
        results.append({
            "title": "Search Error",
            "url": "",
            "snippet": f"Error performing search: {str(e)}",
            "rank": "0"
        })
    
    return results

def generate_summary(query: str, results: List[Dict[str, str]]) -> str:
    if not results:
        return f"No results found for query: {query}"
    
    summary_parts = [f"Research Summary for: {query}\n"]
    summary_parts.append(f"Found {len(results)} relevant sources:\n")
    
    for result in results:
        if result.get("title") != "Search Error":
            summary_parts.append(f"- {result['title']}: {result['snippet'][:100]}...")
    
    return "\n".join(summary_parts)

@app.get("/healthz")
async def healthz():
    return {"status": "ok"}

@app.post("/api/research", response_model=ResearchResult)
async def create_research(request: ResearchRequest):
    import uuid
    research_id = str(uuid.uuid4())
    
    research_results_db[research_id] = {
        "id": research_id,
        "query": request.query,
        "results": [],
        "summary": "",
        "status": "processing"
    }
    
    asyncio.create_task(process_research(research_id, request.query, request.max_results))
    
    return research_results_db[research_id]

async def process_research(research_id: str, query: str, max_results: int):
    results = await search_web(query, max_results)
    summary = generate_summary(query, results)
    
    research_results_db[research_id].update({
        "results": results,
        "summary": summary,
        "status": "completed"
    })

@app.get("/api/research/{research_id}", response_model=ResearchResult)
async def get_research(research_id: str):
    if research_id not in research_results_db:
        raise HTTPException(status_code=404, detail="Research not found")
    
    return research_results_db[research_id]

@app.get("/api/research")
async def list_research():
    return {"research": list(research_results_db.values())}
