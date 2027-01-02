function changeMobileMenuBtn(){
    const btn = document.getElementById('menu-btn')
    const isOpen = btn.classList.toggle('open')

    btn.setAttribute('aria-expanded', isOpen)
    btn.setAttribute('aria-label', isOpen ? 'Fechar menu' : 'Abrir menu')

    document.getElementById('mobile-menu').classList.toggle('open', isOpen)
    document.body.classList.toggle('menu-open', isOpen)
}

function closeMobileMenu(){
    if (document.body.classList.contains('menu-open')) changeMobileMenuBtn()
}

async function getProjects(){
    const response = await fetch('../data/projetos.json')

    if(!response.ok) throw Object.assign(new Error()), { status: response.status }

    return response.json();
}

class Html {
    static escape(text){
        const element = document.createElement('p')
        element.textContent = text ?? ''

        return element.innerHTML.replaceAll('"', '&quot;')
    }

    static paragraphs(text){
        return (text ?? '')
            .split('\n')
            .filter(line => line.trim())
            .map(line => `<p>${Html.escape(line)}</p>`)
            .join('')
    }

    static icon(name){
        return `<span class="icone icone-${name}" aria-hidden="true"></span>`
    }

    static message({ title, text, action = '', tag = 'li', icon = 'discos-vazio', type = 'empty', code = '' }){
        return `
            <${tag} class="message ${type} fade-in">
                <img src="./img/icones/${icon}.svg" alt="">
                ${code && `<small>${Html.escape(code)}</small>`}
                <strong>${title}</strong>
                <p>${text}</p>
                ${action}
            </${tag}>
        `
    }

    static emptyMessage(){
        return Html.message({ title: 'Nada para mostrar por enquanto...', text: 'Os projetos aparecerão aqui em breve.' })
    }
}

class Project {
    constructor(data){
        Object.assign(this, data)
        this.tecnologias = data.tecnologias ?? []
    }

    get url(){
        return `./projeto.html?id=${encodeURIComponent(this.id)}`
    }

    get date(){
        const day = new Date(`${String(this.concluidoEm).slice(0, 10)}T00:00`)

        return isNaN(day) ? '' : day.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
    }

    matches(search){
        const content = [this.titulo, this.descricao, ...this.tecnologias].join(' ')

        return Project.simplify(content).includes(Project.simplify(search))
    }

    image(){
        const content = this.miniaturaLink
            ? `<img src="${Html.escape(this.miniaturaLink)}" alt="">`
            : Html.icon('projetos')

        return `<figure class="project-image">${content}</figure>`
    }

    tags(limit){
        const items = this.tecnologias.slice(0, limit).map(name => `<li>${Html.escape(name)}</li>`).join('')

        return items && `<ul class="tags">${items}</ul>`
    }

    links(repoClass, repoText, demoText){
        return this.link(this.repoLink, repoClass, 'github', repoText, 'Ver no GitHub')
            + this.link(this.projetoLink, 'btn-primary', 'abrir-link', demoText, 'Acessar projeto')
    }

    link(url, style, icon, text, label){
        if (!/^https?:\/\//.test(url ?? '')) return ''

        return `<a href="${Html.escape(url)}" class="${style}" target="_blank" rel="noopener" aria-label="${label} (abre em nova aba)">${Html.icon(icon)}${text}</a>`
    }

    card(){
        return `
            <li class="card fade-in">
                <a href="${this.url}">
                    ${this.image()}
                    <h3>${Html.escape(this.titulo)}</h3>
                    <p>${Html.escape(this.descricao)}</p>
                    ${this.tags(2)}
                </a>
                <nav class="card-actions" aria-label="Links do projeto">${this.links('btn-dark', 'GitHub', 'Acessar')}</nav>
            </li>
        `
    }

    static simplify(text){
        return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
    }

    static skeleton(){
        return `
            <li class="card" aria-hidden="true">
                <span class="skeleton project-image"></span>
                <span class="skeleton title"></span>
                <span class="skeleton"></span>
                <span class="skeleton short"></span>
                <span class="skeleton button"></span>
            </li>
        `
    }
}

class ProjectsView {
    constructor(container, source){
        this.container = container
        this.source = source

        container.addEventListener('click', event => {
            if (event.target.closest('[data-retry]')) this.load()
        })
        this.watchImages(container)
    }

    watchImages(element){
        element.addEventListener('error', event => {
            if (event.target.matches('.project-image img')) event.target.outerHTML = Html.icon('projetos')
        }, true)
    }

    async load(){
        this.showLoading()

        try {
            const data = await this.source() ?? []
            this.show(data.map(item => new Project(item)))
        } catch (error) {
            console.error(error)
            this.showError(error)
        }
    }

    describe({ status }, offline){
        if (offline) return ['SEM CONEXÃO', 'Verifique sua conexão e tente de novo.']
        if (!status) return ['ERRO', 'Algo falhou ao buscar os projetos.']
        if (status === 404) return ['ERRO 404', 'O endereço dos projetos não foi encontrado.']
        if (status >= 500) return [`ERRO ${status}`, 'O servidor falhou. Tente de novo em instantes.']

        return [`ERRO ${status}`, 'O servidor recusou o pedido.']
    }

    errorMessage(error, tag){
        const [code, text] = this.describe(error, !error.status && error instanceof TypeError)

        return Html.message({
            title: 'Não foi possível carregar os projetos',
            text,
            action: '<button type="button" class="btn-dark" data-retry>Tentar de novo</button>',
            icon: 'discos-erro',
            type: 'error',
            code,
            tag
        })
    }

    showError(error){
        this.container.innerHTML = this.errorMessage(error)
    }
}

class Carousel extends ProjectsView {
    constructor(container, source){
        super(container, source)

        this.controls = document.getElementById('carousel-controls')
        this.previous = document.getElementById('carousel-prev')
        this.next = document.getElementById('carousel-next')

        this.previous.addEventListener('click', () => this.move(-1))
        this.next.addEventListener('click', () => this.move(1))
        container.addEventListener('scroll', () => this.updateControls())
        window.addEventListener('resize', () => this.updateControls())
    }

    showLoading(){
        this.container.innerHTML = Project.skeleton().repeat(3)
    }

    show(projects){
        this.container.innerHTML = projects.length
            ? projects.slice(0, 6).map(project => project.card()).join('')
            : Html.emptyMessage()

        document.getElementById('all-projects').hidden = !projects.length
        this.updateControls()
    }

    move(direction){
        this.container.scrollBy({ left: direction * this.container.clientWidth })
    }

    updateControls(){
        const { scrollLeft, scrollWidth, clientWidth } = this.container
        const end = scrollWidth - clientWidth

        this.controls.hidden = end <= 4 || !this.container.querySelector('a')
        this.previous.disabled = scrollLeft <= 4
        this.next.disabled = scrollLeft >= end - 4
    }
}

class Gallery extends ProjectsView {
    constructor(container, source){
        super(container, source)

        this.projects = []
        this.found = []
        this.page = 1
        this.perPage = 9
        this.section = document.getElementById('gallery')
        this.count = document.getElementById('projects-count')
        this.pagination = document.getElementById('pagination')
        this.numbers = document.getElementById('page-numbers')
        this.position = document.getElementById('page-position')
        this.previous = document.getElementById('page-prev')
        this.next = document.getElementById('page-next')
        this.modal = document.getElementById('search-modal')
        this.results = document.getElementById('search-results')
        this.fields = [document.getElementById('search-desktop'), document.getElementById('search-mobile')]

        this.bindEvents()
    }

    bindEvents(){
        this.fields.forEach(field => field.addEventListener('input', () => this.search(field.value)))
        this.previous.addEventListener('click', () => this.goTo(this.page - 1))
        this.next.addEventListener('click', () => this.goTo(this.page + 1))
        this.numbers.addEventListener('click', event => {
            const button = event.target.closest('button')
            if (button) this.goTo(Number(button.textContent))
        })
        this.container.addEventListener('click', event => {
            if (event.target.closest('[data-clear]')) this.search('')
        })
        document.getElementById('search-open').addEventListener('click', () => this.modal.showModal())
        this.modal.addEventListener('click', event => {
            if (event.target === this.modal) this.modal.close()
        })
    }

    showLoading(){
        this.container.innerHTML = Project.skeleton().repeat(this.perPage)
    }

    show(projects){
        const address = new URLSearchParams(window.location.search)
        const page = Number(address.get('pagina')) || 1

        this.projects = projects
        this.search(address.get('busca') ?? this.fields[0].value)

        if (page > 1 && page <= Math.ceil(this.found.length / this.perPage)) {
            this.page = page
            this.render()
        }
    }

    search(text){
        this.fields.forEach(field => field.value = text)
        this.found = this.projects.filter(project => project.matches(text))
        this.page = 1
        this.render()
        this.renderResults()
    }

    get total(){
        return this.found.length === 1 ? '1 projeto' : `${this.found.length} projetos`
    }

    render(){
        const start = (this.page - 1) * this.perPage

        this.count.textContent = this.found.length ? this.total : ''
        this.container.innerHTML = this.found.length
            ? this.found.slice(start, start + this.perPage).map(project => project.card()).join('')
            : this.emptyMessage()
        this.renderPagination()
        this.saveAddress()
    }

    saveAddress(){
        const address = new URLSearchParams()

        if (this.fields[0].value) address.set('busca', this.fields[0].value)
        if (this.page > 1) address.set('pagina', this.page)

        window.history.replaceState(null, '', address.size ? `?${address}` : window.location.pathname)
    }

    emptyMessage(){
        if (!this.projects.length) return Html.emptyMessage()

        return Html.message({
            title: 'Nada com esse nome',
            text: 'Tente o nome do projeto ou uma tecnologia, como Java.',
            action: '<button type="button" class="btn-dark" data-clear>Limpar busca</button>'
        })
    }

    renderPagination(){
        const pages = Math.ceil(this.found.length / this.perPage)

        this.numbers.innerHTML = Array.from({ length: pages }, (_, index) => {
            const current = index + 1 === this.page ? 'aria-current="page"' : ''
            return `<li><button type="button" class="btn-icon" ${current}>${index + 1}</button></li>`
        }).join('')

        this.pagination.hidden = pages <= 1
        this.position.textContent = `Página ${this.page} de ${pages}`
        this.previous.disabled = this.page === 1
        this.next.disabled = this.page === pages
    }

    renderResults(){
        const links = this.found
            .slice(0, 6)
            .map(project => `<a href="${project.url}">${Html.escape(project.titulo)}</a>`)
            .join('')
        const seeAll = this.found.length > 6 ? `<button type="submit">Ver os ${this.found.length} resultados</button>` : ''

        this.results.innerHTML = `<p role="status">${this.found.length ? this.total : 'Nenhum projeto encontrado'}</p>${links}${seeAll}`
    }

    goTo(page){
        this.page = page
        this.render()
        this.section.scrollIntoView()
        this.count.focus({ preventScroll: true })
    }
}

class ProjectDetails extends ProjectsView {
    constructor(container, source){
        super(container, source)

        this.top = document.getElementById('project-top')
        this.id = new URLSearchParams(window.location.search).get('id')
        this.watchImages(this.top)

        document.getElementById('back-link').addEventListener('click', event => this.goBack(event))
    }

    showLoading(){
        this.top.innerHTML = `
            <span class="skeleton dark project-image"></span>
            <span class="skeleton-text">
                <span class="skeleton dark title"></span>
                <span class="skeleton dark"></span>
                <span class="skeleton dark short"></span>
            </span>
        `
        this.container.innerHTML = `
            <span class="skeleton-text">
                <span class="skeleton title"></span>
                <span class="skeleton"></span>
                <span class="skeleton"></span>
                <span class="skeleton short"></span>
            </span>
        `
    }

    show(projects){
        const project = projects.find(item => String(item.id) === this.id)
        project ? this.showProject(project) : this.showNotFound()
    }

    showProject(project){
        const tags = project.tags()

        document.title = `${project.titulo} | Abraão F. Santos`
        this.top.innerHTML = `
            ${project.image()}
            <header class="fade-in">
                <h1>${Html.escape(project.titulo)}</h1>
                <p>${Html.escape(project.descricao)}</p>
                <nav class="project-links" aria-label="Links do projeto">${project.links('btn-outline', 'Ver no GitHub', 'Acessar projeto')}</nav>
            </header>
        `
        this.container.innerHTML = `
            <article class="fade-in">
                ${this.story('O problema', project.problema)}
                ${this.story('A solução', project.solucao)}
            </article>
            <aside class="fade-in" aria-label="Dados do projeto">
                <dl>
                    ${tags && `<dt>Tecnologias</dt><dd>${tags}</dd>`}
                    ${project.date && `<dt>Concluído em</dt><dd>${project.date}</dd>`}
                </dl>
            </aside>
        `
    }

    story(title, text){
        return text ? `<section><h2>${title}</h2>${Html.paragraphs(text)}</section>` : ''
    }

    showNotFound(){
        this.top.innerHTML = '<h1>Projeto não encontrado</h1>'
        this.container.innerHTML = Html.message({
            title: 'Não achamos esse projeto',
            text: 'O endereço pode estar errado ou o projeto saiu do ar.',
            action: '<a href="./projetos.html" class="btn-dark">Ver todos os projetos</a>',
            tag: 'article'
        })
    }

    showError(error){
        this.top.innerHTML = '<h1>Projeto</h1>'
        this.container.innerHTML = this.errorMessage(error, 'article')
    }

    goBack(event){
        if (!document.referrer.startsWith(window.location.origin)) return

        event.preventDefault()
        window.history.back()
    }
}

class Toast {
    constructor(element){
        this.element = element
        document.getElementById('toast-close').addEventListener('click', () => this.close())
    }

    show(title, text, type = 'informacao'){
        this.element.querySelector('img').src = `./img/icones/${type}.svg`
        document.getElementById('toast-title').textContent = title
        document.getElementById('toast-text').textContent = text
        this.element.classList.add('open')

        clearTimeout(this.timer)
        if (type !== 'erro') this.timer = setTimeout(() => this.close(), 5000)
    }

    close(){
        this.element.classList.remove('open')
    }
}

class ContactForm {
    messages = {
        name: 'Escreva seu nome.',
        email: 'Escreva o e-mail completo, como nome@exemplo.com.',
        message: 'Escreva pelo menos 10 caracteres.'
    }

    constructor(form, toast){
        this.form = form
        this.toast = toast
        this.fields = Object.keys(this.messages).map(id => document.getElementById(id))
        this.button = form.querySelector('[type="submit"]')
        this.label = this.button.innerHTML

        form.addEventListener('submit', event => this.send(event))
        this.fields.forEach(field => field.addEventListener('input', () => this.showError(field, false)))
    }

    isValid(field){
        const size = field.value.trim().length

        return field.validity.valid && size >= Math.max(field.minLength, 1)
    }

    showError(field, invalid){
        field.setAttribute('aria-invalid', invalid)
        document.getElementById(`${field.id}-error`).textContent = invalid ? this.messages[field.id] : ''
    }

    async send(event){
        event.preventDefault()
        if (this.button.disabled) return

        this.fields.forEach(field => this.showError(field, !this.isValid(field)))

        const invalid = this.fields.find(field => !this.isValid(field))
        if (invalid) return invalid.focus()

        const data = new FormData(this.form)
        data.set('_subject', `Contato pelo portfólio: ${data.get('name').trim()}`)
        this.setSending(true)

        try {
            await this.post(data)
            this.form.reset()
            this.toast.show('Mensagem enviada', 'Obrigado pelo contato. Respondo por e-mail.', 'sucesso')
        } catch {
            this.toast.show('A mensagem não foi enviada', 'Seu texto continua aqui. Confira a conexão e tente de novo.', 'erro')
        } finally {
            this.setSending(false)
        }
    }

    async post(data){
        const response = await fetch(this.form.action, {
            method: 'POST',
            body: data,
            headers: { Accept: 'application/json' },
            signal: AbortSignal.timeout(15000)
        })

        if (!response.ok) throw new Error(response.status)
    }

    setSending(sending){
        this.fields.forEach(field => field.readOnly = sending)
        this.button.disabled = sending
        this.button.innerHTML = sending
            ? '<span class="spinner" aria-hidden="true"></span> Enviando...'
            : this.label
    }
}

class Portfolio {
    views = {
        'carousel': Carousel,
        'projects-grid': Gallery,
        'project-body': ProjectDetails
    }

    start(){
        this.bindMenu()
        this.loadProjects()

        const form = document.getElementById('contact-form')
        if (form) new ContactForm(form, new Toast(document.getElementById('toast')))
    }

    loadProjects(){
        Object.entries(this.views).forEach(([id, View]) => {
            const container = document.getElementById(id)
            if (container) new View(container, getProjects).load()
        })
    }

    bindMenu(){
        document.getElementById('mobile-menu').addEventListener('click', event => {
            if (event.target.closest('a')) closeMobileMenu()
        })
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape') closeMobileMenu()
        })
        window.matchMedia('(min-width: 720px)').addEventListener('change', closeMobileMenu)
    }
}

new Portfolio().start()
