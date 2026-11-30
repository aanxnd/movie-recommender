"""Fictional provider linking; real JWT policy, HTTP routes and isolated storage."""
from uuid import uuid4

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import database, security
from app.models import UserIdentity, GroupInvitation
from test_provisioning_routes import setup_route, identity_engine, account, evidence, pg_engine
from test_provisioning import counts


@pytest.mark.parametrize('provider', ['google', 'discord', 'github'])
def test_oauth_provisioning_retry_preserves_numeric_profile_ratings_and_invitations(setup_route, provider):
    s = setup_route
    s.user['factors'] = []
    s.user['identities'] = [dict(provider=provider, identity_data={'email': s.user['email'], 'email_verified': True})]
    headers = {**s.headers, 'Authorization': 'Bearer ' + s.evidence.sign({
        'amr': [{'method': 'oauth', 'timestamp': s.evidence.now-30}]})}
    assert s.client.get('/auth/profile', headers=headers).json() == {'status': 'eligible'}
    first = s.client.post('/auth/profile', headers=headers, json={'username': 'SocialFan'})
    assert first.status_code == 200
    with Session(s.engine) as session, session.begin():
        identity = session.scalar(select(UserIdentity))
        local_id = identity.user_id
        database.register_movies(session, [10]); database.save_rating(session, local_id, 10, 4.5)
        invitation, _ = security.issue_invitation(session, local_id)
    # Simulated provider linking retains the subject; the app does not inspect emails/providers.
    s.user['identities'].append(dict(provider='email', identity_data={'email': s.user['email']}))
    assert s.client.post('/auth/profile', headers=headers, json={'username': 'Different'}).json() == first.json()
    with Session(s.engine) as session:
        assert session.scalar(select(UserIdentity)).user_id == local_id
        assert database.get_user_profile(session, local_id) == {10: 4.5}
        assert session.get(GroupInvitation, local_id).token_hash == security.token_hash(invitation)
    assert counts(s.engine) == (1, 1, 0, 1, 1)
    s.user['id'] = str(uuid4())  # A same-email identity cannot substitute another UUID.
    assert s.client.get('/auth/profile', headers=headers).status_code == 401
    assert counts(s.engine) == (1, 1, 0, 1, 1)
