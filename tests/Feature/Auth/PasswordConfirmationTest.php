<?php

use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('confirm password screen can be rendered', function () {
    $user = User::factory()->create();

    $response = $this->actingAs($user)->get(route('password.confirm'));

    $response->assertOk();

    $response->assertInertia(fn (Assert $page) => $page
        ->component('auth/confirm-password'),
    );
});

test('password confirmation requires authentication', function () {
    $response = $this->get(route('password.confirm'));

    $response->assertRedirect(route('login'));
});

test('password and fortify messages are translated to Slovak', function () {
    app()->setLocale('sk');

    expect(__('validation.confirmed', ['attribute' => 'heslo']))->toBe('Potvrdenie poľa heslo sa nezhoduje.')
        ->and(__('validation.password.uncompromised', ['attribute' => 'heslo']))->toContain('uniknutých')
        ->and(__('The provided password was incorrect.'))->toBe('Zadané heslo nie je správne.')
        ->and(__('All rights reserved.'))->toBe('Všetky práva vyhradené.');
});
