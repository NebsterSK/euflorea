<?php

use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('guests cannot see the user list', function () {
    $this->get(route('admin.users.index'))->assertRedirect(route('login'));
});

test('signed-in users see all accounts sorted by name, with their own marked', function () {
    $current = User::factory()->create(['name' => 'Zuzana Kvetová']);
    User::factory()->create(['name' => 'Anna Ružová']);

    $this->actingAs($current)
        ->get(route('admin.users.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/users/index')
            ->has('users', 2)
            ->where('users.0.name', 'Anna Ružová')
            ->where('users.0.isCurrent', false)
            ->where('users.1.isCurrent', true)
            ->missing('users.0.password'));
});

test('users are searched by name and email', function () {
    $current = User::factory()->create(['name' => 'Zuzana Kvetová', 'email' => 'zuzana@example.com']);
    User::factory()->create(['name' => 'Anna Ružová', 'email' => 'anna@example.com']);

    foreach (['Ružov', 'anna@'] as $term) {
        $this->actingAs($current)
            ->get(route('admin.users.index', ['filter' => ['search' => $term]]))
            ->assertInertia(fn (Assert $page) => $page
                ->has('users', 1)
                ->where('users.0.name', 'Anna Ružová'));
    }
});

test('a user search containing a comma is matched literally', function () {
    $current = User::factory()->create(['name' => 'Zuzana Kvetová']);
    User::factory()->create(['name' => 'Ružová, Anna']);

    $this->actingAs($current)
        ->get(route('admin.users.index', ['filter' => ['search' => 'Ružová, Anna']]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('users', 1)
            ->where('users.0.name', 'Ružová, Anna'));
});

test('an unknown sort is rejected', function () {
    $this->actingAs(User::factory()->create())
        ->get(route('admin.users.index', ['sort' => 'password']))
        ->assertSessionHasErrors('sort');
});
