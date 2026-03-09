/**
 * Zenith Blog V2 - Main JavaScript
 * Handles article rendering, navigation, and interactions
 * Supports automatic article discovery (no manual index needed)
 */

(function() {
    'use strict';

    // Configuration
    const DATA_PATH = 'data/';
    const ARTICLE_FILE_PREFIX = 'article-';
    const ARTICLE_FILE_SUFFIX = '.json';
    const MAX_ARTICLES = 100;

    // Category color mapping
    const categoryColors = {
        '设计思考': 'design',
        '技术实践': 'tech',
        '生活随笔': 'life',
        '设计': 'design',
        '技术': 'tech',
        '生活': 'life',
        '思考': 'thought'
    };

    // DOM Elements
    const elements = {
        loading: document.getElementById('loading'),
        header: document.getElementById('header'),
        article: document.getElementById('article'),
        articleList: document.getElementById('article-list'),
        articleTitle: document.getElementById('article-title'),
        articleCategory: document.getElementById('article-category'),
        articleDate: document.getElementById('article-date'),
        articleExcerpt: document.getElementById('article-excerpt'),
        articleContent: document.getElementById('article-content'),
        listContainer: document.getElementById('list-container'),
        backButton: document.getElementById('back-button')
    };

    // State
    let articleIndex = [];
    let articleCache = new Map();
    let currentArticleId = null;

    /**
     * Initialize the blog
     */
    async function init() {
        try {
            // Auto-discover all articles
            await discoverArticles();

            // Check URL parameters for article ID
            const urlParams = new URLSearchParams(window.location.search);
            const articleId = urlParams.get('id');

            if (articleId) {
                // Show specific article
                currentArticleId = parseInt(articleId);
                await renderArticle(currentArticleId);
            } else {
                // Show article list (home page)
                renderArticleList();
            }

            // Initialize header scroll effect
            initHeaderScroll();

            // Hide loading screen
            hideLoading();

        } catch (error) {
            console.error('Failed to initialize blog:', error);
            showError('无法加载文章，请稍后重试。');
        }
    }

    /**
     * Auto-discover articles by trying to fetch files sequentially
     */
    async function discoverArticles() {
        const discovered = [];

        for (let i = 1; i <= MAX_ARTICLES; i++) {
            const filename = `${ARTICLE_FILE_PREFIX}${i}${ARTICLE_FILE_SUFFIX}`;
            const filepath = DATA_PATH + filename;

            try {
                const response = await fetch(filepath);

                if (!response.ok) {
                    if (i > 1 && response.status === 404) {
                        break;
                    }
                    continue;
                }

                const article = await response.json();

                discovered.push({
                    id: article.id || i,
                    title: article.title || '无标题',
                    date: article.date || '',
                    category: article.category || '未分类',
                    excerpt: article.excerpt || '',
                    file: filename
                });

            } catch (error) {
                console.warn(`Failed to load ${filename}:`, error);
                if (i > 1) break;
            }
        }

        // Sort by date (newest first)
        discovered.sort((a, b) => new Date(b.date) - new Date(a.date));

        // Re-assign sequential IDs based on sorted order
        articleIndex = discovered.map((article, index) => ({
            ...article,
            id: index + 1
        }));
    }

    /**
     * Load full article content from file
     */
    async function loadArticleContent(articleId) {
        if (articleCache.has(articleId)) {
            return articleCache.get(articleId);
        }

        const articleMeta = articleIndex.find(a => a.id === articleId);
        if (!articleMeta || !articleMeta.file) {
            throw new Error('Article not found');
        }

        const response = await fetch(DATA_PATH + articleMeta.file);
        if (!response.ok) {
            throw new Error('Failed to fetch article');
        }

        const article = await response.json();
        articleCache.set(articleId, article);

        return article;
    }

    /**
     * Get category color class
     */
    function getCategoryClass(category) {
        const lowerCategory = category.toLowerCase();
        for (const [key, value] of Object.entries(categoryColors)) {
            if (lowerCategory.includes(key.toLowerCase())) {
                return value;
            }
        }
        return 'design';
    }

    /**
     * Render a specific article
     */
    async function renderArticle(articleId) {
        try {
            const articleMeta = articleIndex.find(a => a.id === articleId);

            if (!articleMeta) {
                showError('文章不存在');
                return;
            }

            const article = await loadArticleContent(articleId);

            // Update page metadata
            document.title = `${article.title || articleMeta.title} | Zenith Blog`;
            updateMetaDescription(article.excerpt || articleMeta.excerpt);

            // Show article view, hide list
            elements.article.style.display = 'block';
            elements.article.classList.add('active');
            elements.articleList.style.display = 'none';

            // Populate article content
            elements.articleTitle.textContent = article.title || articleMeta.title;
            elements.articleCategory.textContent = article.category || articleMeta.category;
            elements.articleCategory.className = 'article-category ' + getCategoryClass(article.category || articleMeta.category);
            elements.articleDate.textContent = formatDate(article.date || articleMeta.date);
            elements.articleExcerpt.textContent = article.excerpt || articleMeta.excerpt;
            elements.articleContent.innerHTML = article.content;

            // Update navigation
            updateNavigation(articleId);

            // Scroll to top
            window.scrollTo({ top: 0, behavior: 'smooth' });

        } catch (error) {
            console.error('Failed to render article:', error);
            showError('加载文章失败，请稍后重试。');
        }
    }

    /**
     * Render article list (home page)
     */
    function renderArticleList() {
        // Show list view, hide single article
        elements.article.style.display = 'none';
        elements.article.classList.remove('active');
        elements.articleList.style.display = 'block';

        // Clear and populate list
        elements.listContainer.innerHTML = '';

        // Update article count
        updateArticleCount();

        if (articleIndex.length === 0) {
            elements.listContainer.innerHTML = `
                <div style="text-align: center; padding: 48px 24px; color: var(--text-secondary);">
                    <p>暂无文章</p>
                    <p style="margin-top: 12px; font-size: 0.875rem;">在 data/ 文件夹中添加 article-1.json 开始写作</p>
                </div>
            `;
            return;
        }

        articleIndex.forEach(article => {
            const card = createArticleCard(article);
            elements.listContainer.appendChild(card);
        });
    }

    /**
     * Update article count display
     */
    function updateArticleCount() {
        const countElement = document.querySelector('.article-count');
        if (countElement && articleIndex.length > 0) {
            countElement.textContent = `共 ${articleIndex.length} 篇文章`;
        }
    }

    /**
     * Create article card element
     */
    function createArticleCard(article) {
        const card = document.createElement('article');
        card.className = 'article-card';
        card.setAttribute('role', 'button');
        card.setAttribute('tabindex', '0');

        const categoryClass = getCategoryClass(article.category);

        card.innerHTML = `
            <div class="card-meta">
                <span class="card-category ${categoryClass}">${article.category}</span>
                <span class="card-divider">·</span>
                <time class="card-date">${formatDate(article.date)}</time>
            </div>
            <h2 class="card-title">${article.title}</h2>
            <p class="card-excerpt">${article.excerpt}</p>
        `;

        card.addEventListener('click', () => {
            navigateToArticle(article.id);
        });

        card.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                navigateToArticle(article.id);
            }
        });

        return card;
    }

    /**
     * Navigate to article
     */
    function navigateToArticle(articleId) {
        const url = new URL(window.location.href);
        url.searchParams.set('id', articleId.toString());
        window.history.pushState({ articleId }, '', url);
        renderArticle(articleId);
    }

    /**
     * Update article navigation (prev/next)
     */
    function updateNavigation(currentId) {
        const navContainer = document.querySelector('.article-nav');
        if (!navContainer) return;

        const currentIndex = articleIndex.findIndex(a => a.id === currentId);
        const prevArticle = articleIndex[currentIndex - 1];
        const nextArticle = articleIndex[currentIndex + 1];

        const prevLink = navContainer.querySelector('.prev');
        const nextLink = navContainer.querySelector('.next');

        if (prevArticle) {
            prevLink.querySelector('.nav-title').textContent = prevArticle.title;
            prevLink.onclick = (e) => {
                e.preventDefault();
                navigateToArticle(prevArticle.id);
            };
            prevLink.style.opacity = '1';
            prevLink.style.pointerEvents = 'auto';
        } else {
            prevLink.querySelector('.nav-title').textContent = '已经是第一篇';
            prevLink.style.opacity = '0.5';
            prevLink.style.pointerEvents = 'none';
        }

        if (nextArticle) {
            nextLink.querySelector('.nav-title').textContent = nextArticle.title;
            nextLink.onclick = (e) => {
                e.preventDefault();
                navigateToArticle(nextArticle.id);
            };
            nextLink.style.opacity = '1';
            nextLink.style.pointerEvents = 'auto';
        } else {
            nextLink.querySelector('.nav-title').textContent = '已经是最后一篇';
            nextLink.style.opacity = '0.5';
            nextLink.style.pointerEvents = 'none';
        }
    }

    /**
     * Initialize header scroll effect
     */
    function initHeaderScroll() {
        let lastScroll = 0;

        window.addEventListener('scroll', () => {
            const currentScroll = window.pageYOffset;

            if (currentScroll > 50) {
                elements.header.classList.add('scrolled');
            } else {
                elements.header.classList.remove('scrolled');
            }

            lastScroll = currentScroll;
        }, { passive: true });
    }

    /**
     * Format date string
     */
    function formatDate(dateString) {
        if (!dateString) return '';
        const date = new Date(dateString);
        const options = { year: 'numeric', month: 'long', day: 'numeric' };
        return date.toLocaleDateString('zh-CN', options);
    }

    /**
     * Update meta description
     */
    function updateMetaDescription(description) {
        let meta = document.querySelector('meta[name="description"]');
        if (!meta) {
            meta = document.createElement('meta');
            meta.name = 'description';
            document.head.appendChild(meta);
        }
        meta.content = description || '';
    }

    /**
     * Hide loading screen
     */
    function hideLoading() {
        setTimeout(() => {
            elements.loading.classList.add('hidden');
        }, 300);
    }

    /**
     * Show error message
     */
    function showError(message) {
        elements.loading.classList.add('hidden');
        elements.articleContent.innerHTML = `
            <div style="text-align: center; padding: 48px 24px;">
                <p style="color: var(--text-secondary); font-size: 1.125rem;">${message}</p>
                <a href="index.html" style="display: inline-block; margin-top: 24px; color: var(--accent-primary); text-decoration: none;">返回首页</a>
            </div>
        `;
    }

    // Handle browser back/forward navigation
    window.addEventListener('popstate', async (e) => {
        if (e.state && e.state.articleId) {
            await renderArticle(e.state.articleId);
        } else {
            renderArticleList();
        }
    });

    // Handle back button click
    if (elements.backButton) {
        elements.backButton.addEventListener('click', (e) => {
            if (e.shiftKey || e.ctrlKey || e.metaKey) {
                // Allow opening in new tab
                return;
            }
            e.preventDefault();
            const url = new URL(window.location.href);
            url.searchParams.delete('id');
            window.history.pushState({}, '', url);
            renderArticleList();
        });
    }

    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
