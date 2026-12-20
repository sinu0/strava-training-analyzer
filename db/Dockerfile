FROM pgvector/pgvector:0.8.6-pg16-bookworm

# Install PostGIS together with the matching server minor: a newer PostGIS build can need symbols
# from a newer PostgreSQL 16.x than the base image ships (PostGIS 3.7 + 16.15 failed to load).
# The tiger geocoder is a separate package since 3.7; the live database has the extension.
RUN apt-get update \
    && apt-get install -y --no-install-recommends postgresql-16 postgresql-16-postgis-3 postgresql-16-postgis-tiger-geocoder \
    && rm -rf /var/lib/apt/lists/*
