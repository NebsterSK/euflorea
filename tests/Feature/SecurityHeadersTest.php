<?php

test('responses carry the baseline security headers', function () {
    $this->get(route('index'))
        ->assertOk()
        ->assertHeader('X-Frame-Options', 'SAMEORIGIN')
        ->assertHeader('X-Content-Type-Options', 'nosniff')
        ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
});

test('HSTS is not sent outside production', function () {
    $this->get(route('index'))->assertHeaderMissing('Strict-Transport-Security');
});

test('HSTS is sent on secure requests in production', function () {
    $this->app->detectEnvironment(fn () => 'production');

    $this->get(secure_url(route('index', absolute: false)))
        ->assertHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
});
