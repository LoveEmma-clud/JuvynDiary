-- Keep Supabase's automatic RLS event trigger available to the database,
-- but prevent API roles from invoking its SECURITY DEFINER function directly.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
