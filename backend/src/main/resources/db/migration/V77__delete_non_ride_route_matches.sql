-- Runs, walks and virtual rides were matched as rides before RouteMatchingService skipped them; reads already hide them.
DELETE FROM matched_routes m USING activities a
    WHERE a.id = m.activity_id AND a.sport_type IN ('running', 'walking', 'virtual_ride');
-- A usable fingerprint without a match row would be picked as a candidate that has no group.
DELETE FROM route_fingerprints f USING activities a
    WHERE a.id = f.activity_id AND a.sport_type IN ('running', 'walking', 'virtual_ride') AND f.capability = 'AVAILABLE';
DELETE FROM route_groups g
    WHERE NOT EXISTS (SELECT 1 FROM matched_routes m WHERE m.route_group_id = g.id);
