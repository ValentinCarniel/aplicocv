"""Diccionario de habilidades técnicas y blandas, con sinónimos en español e inglés.

Cada skill tiene un nombre canónico (lo que ve el usuario), una categoría y alias.
Los alias se comparan sobre texto normalizado (minúsculas y sin acentos), respetando
límites de palabra, por eso "Java" no coincide dentro de "JavaScript".

Algunas skills son palabras comunes ("Go", "C", "R", "Express", "Spring", "SOLID"):
para esas se usan patrones *case-sensitive* específicos y no se agrega el nombre canónico
como alias, evitando falsos positivos ("go to market", "solid understanding").
"""
from __future__ import annotations

import unicodedata

_RAW: dict[str, dict[str, list[str]]] = {
    "languages": {
        "Python": ["python3", "python 3"],
        "JavaScript": ["js", "ecmascript", "es6", "es2015", "vanilla js"],
        "TypeScript": ["ts"],
        "Java": ["java 8", "java 11", "java 17", "java 21", "java se", "java ee"],
        "C#": ["csharp", "c sharp"],
        "C++": ["cpp"],
        "Go": ["golang", "go lang"],
        "C": [],
        "R": ["rstudio", "r studio"],
        "PHP": ["php 8"],
        "Ruby": [],
        "Kotlin": [],
        "Swift": [],
        "Rust": [],
        "Scala": [],
        "Dart": [],
        "Elixir": [],
        "Perl": [],
        "Objective-C": ["objective c", "objc"],
        "Visual Basic": ["vb.net", "vba", "vb6"],
        "COBOL": [],
        "Bash": ["shell scripting", "shell script", "bash scripting", "shell"],
        "PowerShell": [],
        "Solidity": [],
        "MATLAB": [],
    },
    "frontend": {
        "React": ["react.js", "reactjs", "react js", "react 18", "react hooks"],
        "Next.js": ["nextjs", "next js"],
        "Vue.js": ["vue", "vuejs", "vue js", "vue 3"],
        "Nuxt": ["nuxt.js", "nuxtjs"],
        "Angular": ["angularjs", "angular.js"],
        "Svelte": ["sveltekit"],
        "Astro": [],
        "HTML": ["html5"],
        "CSS": ["css3"],
        "Sass": ["scss"],
        "Tailwind CSS": ["tailwind", "tailwindcss"],
        "Bootstrap": [],
        "Material UI": ["mui", "material-ui"],
        "Redux": ["redux toolkit"],
        "Zustand": [],
        "React Query": ["tanstack query"],
        "jQuery": [],
        "Vite": ["vitejs"],
        "Webpack": [],
        "Three.js": ["threejs"],
        "Responsive Design": [
            "responsive", "diseno responsive", "diseno responsivo", "mobile first", "mobile-first",
        ],
        "Accessibility": ["accesibilidad", "a11y", "wcag"],
    },
    "backend": {
        "Node.js": ["node", "nodejs", "node js"],
        "Express": ["express.js", "expressjs"],
        "NestJS": ["nest.js", "nest js"],
        "Django": ["django rest framework", "drf"],
        "Flask": [],
        "FastAPI": ["fast api"],
        "Spring Boot": ["springboot", "spring framework", "spring mvc"],
        ".NET": ["dotnet", "dot net", "asp.net", "asp.net core", ".net core", ".net framework", "net core"],
        "Laravel": [],
        "Symfony": [],
        "Ruby on Rails": ["rails", "ror"],
        "REST APIs": [
            "rest", "restful", "api rest", "apis rest", "rest api", "api restful", "apis restful",
        ],
        "GraphQL": ["apollo"],
        "gRPC": [],
        "WebSockets": ["websocket", "socket.io", "socketio"],
        "Microservices": ["microservicios", "microservice", "microservicio", "micro services"],
        "Serverless": [],
        "OAuth": ["oauth2", "oauth 2.0", "openid connect", "oidc"],
        "JWT": ["json web token", "json web tokens"],
        "Hibernate": ["jpa"],
        "SQLAlchemy": [],
        "Prisma": [],
        "Pydantic": [],
        "Celery": [],
        "RabbitMQ": [],
        "Kafka": ["apache kafka"],
    },
    "databases": {
        "SQL": [],
        "PostgreSQL": ["postgres", "postgre", "psql", "postgre sql"],
        "MySQL": ["mariadb"],
        "SQL Server": ["microsoft sql server", "mssql", "ms sql", "t-sql", "tsql"],
        "Oracle": ["oracle db", "pl/sql", "plsql"],
        "SQLite": [],
        "MongoDB": ["mongo", "mongoose"],
        "Redis": [],
        "Elasticsearch": ["elastic search", "opensearch"],
        "DynamoDB": ["dynamo db"],
        "Cassandra": [],
        "Firebase": ["firestore"],
        "Supabase": [],
        "Neo4j": [],
        "Snowflake": [],
        "BigQuery": ["big query"],
        "NoSQL": ["no sql"],
        "Database Design": [
            "modelado de datos", "modelado de base de datos", "modelado de bases de datos",
            "diseno de base de datos", "diseno de bases de datos", "data modeling",
            "database design", "normalizacion",
        ],
    },
    "cloud": {
        "AWS": ["amazon web services", "ec2", "amazon s3", "aws lambda", "cloudformation"],
        "Azure": ["microsoft azure"],
        "Google Cloud": ["gcp", "google cloud platform", "cloud run", "app engine"],
        "Vercel": [],
        "Netlify": [],
        "Heroku": [],
        "Cloudflare": [],
        "DigitalOcean": ["digital ocean"],
    },
    "devops": {
        "Docker": ["docker compose", "docker-compose", "dockerfile", "contenedores", "containers"],
        "Kubernetes": ["k8s", "eks", "aks", "gke", "helm"],
        "CI/CD": [
            "ci cd", "ci-cd", "continuous integration", "integracion continua",
            "despliegue continuo", "continuous delivery", "continuous deployment",
        ],
        "GitHub Actions": [],
        "GitLab CI": ["gitlab ci/cd", "gitlab-ci"],
        "Jenkins": [],
        "Terraform": ["infrastructure as code", "infraestructura como codigo"],
        "Ansible": [],
        "Linux": ["ubuntu", "debian", "centos", "red hat", "rhel", "unix"],
        "Nginx": [],
        "Prometheus": [],
        "Grafana": [],
        "Datadog": [],
    },
    "data": {
        "Pandas": [],
        "NumPy": [],
        "scikit-learn": ["sklearn", "scikit learn"],
        "TensorFlow": ["keras"],
        "PyTorch": ["torch"],
        "Machine Learning": ["aprendizaje automatico", "ml"],
        "Deep Learning": ["aprendizaje profundo"],
        "NLP": ["natural language processing", "procesamiento de lenguaje natural"],
        "LLMs": [
            "llm", "large language models", "large language model", "openai", "gpt",
            "rag", "genai", "generative ai", "ia generativa",
        ],
        "LangChain": [],
        "Data Analysis": ["analisis de datos", "data analytics", "analitica de datos"],
        "Data Visualization": ["visualizacion de datos", "dataviz"],
        "Statistics": ["estadistica"],
        "Power BI": ["powerbi"],
        "Tableau": [],
        "Excel": ["microsoft excel", "excel avanzado"],
        "ETL": ["elt", "data pipelines", "pipelines de datos"],
        "Apache Spark": ["spark", "pyspark"],
        "Airflow": ["apache airflow"],
        "dbt": [],
        "Jupyter": ["jupyter notebook", "jupyter notebooks"],
    },
    "testing": {
        "Unit Testing": [
            "unit tests", "unit test", "unit testing", "testing unitario", "pruebas unitarias",
            "tests unitarios", "test unitarios",
        ],
        "Integration Testing": [
            "integration tests", "integration testing", "pruebas de integracion",
            "tests de integracion",
        ],
        "E2E Testing": ["e2e", "end to end", "end-to-end"],
        "TDD": ["test driven development", "desarrollo guiado por pruebas"],
        "Pytest": [],
        "Jest": [],
        "Vitest": [],
        "Cypress": [],
        "Playwright": [],
        "Selenium": [],
        "JUnit": [],
        "QA": ["quality assurance", "aseguramiento de calidad"],
    },
    "mobile": {
        "React Native": [],
        "Flutter": [],
        "Android": [],
        "iOS": [],
        "Expo": [],
        "Ionic": [],
        "Jetpack Compose": [],
        "SwiftUI": [],
    },
    "tools": {
        "Git": [],
        "GitHub": [],
        "GitLab": [],
        "Bitbucket": [],
        "Jira": [],
        "Confluence": [],
        "Postman": [],
        "Swagger": ["openapi"],
        "Figma": [],
        "VS Code": ["vscode", "visual studio code"],
        "Notion": [],
        "Trello": [],
        "npm": ["yarn", "pnpm"],
    },
    "methodologies": {
        "Scrum": [],
        "Agile": ["agile", "metodologias agiles", "metodologia agil", "agile methodologies"],
        "Kanban": [],
        "Clean Code": ["codigo limpio"],
        "SOLID": ["principios solid", "solid principles"],
        "Design Patterns": ["patrones de diseno", "design pattern"],
        "OOP": [
            "poo", "programacion orientada a objetos", "object oriented programming",
            "object-oriented", "orientada a objetos", "orientado a objetos",
        ],
        "Functional Programming": ["programacion funcional"],
        "Clean Architecture": ["arquitectura limpia", "arquitectura hexagonal", "hexagonal architecture"],
        "DDD": ["domain driven design", "domain-driven design"],
        "MVC": [],
        "Code Review": ["code reviews", "revision de codigo", "revisiones de codigo"],
        "Data Structures & Algorithms": [
            "estructuras de datos", "algoritmos", "algorithms", "data structures",
        ],
        "System Design": ["diseno de sistemas", "arquitectura de software", "software architecture"],
        "OWASP": ["seguridad web", "web security"],
    },
    "soft": {
        "Teamwork": ["trabajo en equipo", "team player", "colaboracion", "collaboration"],
        "Communication": ["comunicacion", "communication skills", "comunicacion efectiva"],
        "Problem Solving": ["resolucion de problemas", "problem-solving", "problem solving"],
        "Leadership": ["liderazgo"],
        "Proactivity": ["proactividad", "proactivo", "proactiva", "proactive"],
        "Autonomy": ["autonomia", "autonomo", "autonoma", "self-starter", "autonomous"],
        "Critical Thinking": ["pensamiento critico"],
        "Adaptability": ["adaptabilidad", "flexibilidad"],
        "Mentoring": ["mentoria", "mentorship"],
    },
    "spoken": {
        "English": ["ingles"],
        "Spanish": ["espanol", "castellano"],
        "Portuguese": ["portugues"],
    },
}

# Patrones case-sensitive para skills que son palabras comunes.
CASE_SENSITIVE_PATTERNS: dict[str, list[str]] = {
    "Go": [r"(?<![\w.#+\-/'])Go(?![\w.#+\-'])"],
    "C": [r"(?<![\w.#+\-'])C(?![\w#+.'\-]|\s*(?:#|\+\+|sharp))"],
    "R": [r"(?<![\w.&'/\-])R(?![\w.&'/\-+])"],
    "Express": [r"(?<![\w.])Express(?![\w])"],
    "Spring Boot": [r"(?<![\w.])Spring(?![\w])"],
    "SOLID": [r"(?<![\w.])SOLID(?![\w])"],
    "Swift": [r"(?<![\w.])Swift(?![\w])"],
    "Rust": [r"(?<![\w.])Rust(?![\w])"],
    "Ruby": [r"(?<![\w.])Ruby(?![\w])"],
    "Dart": [r"(?<![\w.])Dart(?![\w])"],
}

# Skills cuyo nombre canónico NO debe usarse como alias case-insensitive.
_NO_CANONICAL_ALIAS = {"Go", "C", "R", "Express", "SOLID", "Swift", "Rust", "Ruby", "Dart"}

CATEGORIES: tuple[str, ...] = tuple(_RAW.keys())


def _norm(text: str) -> str:
    return "".join(
        (unicodedata.normalize("NFD", ch)[:1] or ch).lower() for ch in text
    )


def _build() -> tuple[dict[str, str], dict[str, set[str]]]:
    categories: dict[str, str] = {}
    aliases: dict[str, set[str]] = {}
    for category, skills in _RAW.items():
        for skill, skill_aliases in skills.items():
            categories[skill] = category
            names = {_norm(a) for a in skill_aliases}
            if skill not in _NO_CANONICAL_ALIAS:
                names.add(_norm(skill))
            aliases[skill] = names
    return categories, aliases


SKILL_CATEGORY, ALIASES = _build()
CASE_SENSITIVE_PATTERNS = {k: v for k, v in CASE_SENSITIVE_PATTERNS.items() if k in SKILL_CATEGORY}
