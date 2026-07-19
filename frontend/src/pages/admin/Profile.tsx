import React, { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api, getResumeDownloadUrl } from '@/services/api'
import type { Profile } from '@/types'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { API_ROUTES, QUERY_KEYS } from '@/constants'

export function AdminProfile() {
  const queryClient = useQueryClient()
  const [file, setFile] = useState<File | null>(null)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')

  const changePasswordMutation = useMutation({
    mutationFn: (data: { currentPassword: string; newPassword: string }) =>
      api.post(API_ROUTES.ADMIN_CHANGE_PASSWORD, {
        current_password: data.currentPassword,
        new_password: data.newPassword,
      }),
    onSuccess: () => {
      toast.success('Password changed successfully!')
      setCurrentPassword('')
      setNewPassword('')
    },
    onError: (err) => toast.error(err.message || 'Failed to change password'),
  })

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentPassword || !newPassword) return
    changePasswordMutation.mutate({ currentPassword, newPassword })
  }

  const { register, handleSubmit, reset } = useForm()

  const { data: profileResp, isLoading } = useQuery({
    queryKey: QUERY_KEYS.ADMIN_PROFILE,
    queryFn: () => api.get<Profile>(API_ROUTES.ADMIN_PROFILE)
  })
  const profile = profileResp?.data

  useEffect(() => {
    if (profile) {
      reset({
        fullName: profile.fullName,
        headline: profile.headline,
        summary: profile.summary,
        location: profile.location,
        email: profile.email,
        phone: profile.phone,
        githubUrl: profile.githubUrl,
        linkedinUrl: profile.linkedinUrl,
        profileImageUrl: profile.profileImageUrl
      })
    }
  }, [profile, reset])

  const profileMutation = useMutation({
    mutationFn: (data: Record<string, unknown>) => api.put(API_ROUTES.ADMIN_PROFILE, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.ADMIN_PROFILE })
      toast.success('Profile details updated successfully!')
    },
    onError: () => toast.error('Failed to update profile details')
  })

  const uploadMutation = useMutation({
    // Do NOT set Content-Type manually: the browser/axios must set
    // multipart/form-data WITH the boundary token, or the backend can't parse the file.
    mutationFn: (formData: FormData) => api.post(API_ROUTES.ADMIN_PROFILE_RESUME, formData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.ADMIN_PROFILE })
      toast.success('Resume uploaded successfully!')
      setFile(null)
    },
    onError: (err) => {
      toast.error(err.message || 'Failed to upload resume')
    }
  })

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setFile(e.target.files[0])
    }
  }

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault()
    if (!file) return
    const formData = new FormData()
    formData.append('file', file)
    uploadMutation.mutate(formData)
  }

  const onProfileSubmit = (data: Record<string, unknown>) => {
    profileMutation.mutate(data)
  }

  if (isLoading) return <div className="p-8">Loading profile...</div>

  return (
    <div className="space-y-8">
      <h1 className="text-4xl font-bold">Profile & Resume Management</h1>

      <Card>
        <CardHeader>
          <CardTitle>Profile Details</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onProfileSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="fullName">Full Name</Label>
                <Input id="fullName" {...register('fullName')} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="headline">Headline</Label>
                <Input id="headline" {...register('headline')} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" {...register('email')} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone</Label>
                <Input id="phone" {...register('phone')} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="location">Location</Label>
                <Input id="location" {...register('location')} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="githubUrl">GitHub URL</Label>
                <Input id="githubUrl" {...register('githubUrl')} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="linkedinUrl">LinkedIn URL</Label>
                <Input id="linkedinUrl" {...register('linkedinUrl')} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="profileImageUrl">Profile Image URL</Label>
                <Input id="profileImageUrl" {...register('profileImageUrl')} />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="summary">Summary</Label>
              <Textarea id="summary" {...register('summary')} className="min-h-[100px]" />
            </div>
            <Button type="submit" disabled={profileMutation.isPending}>
              {profileMutation.isPending ? 'Saving...' : 'Save Profile Changes'}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Resume Upload</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="mb-6 space-y-2">
            <h3 className="font-semibold">Current Resume</h3>
            {profile?.resumeUrl ? (
              <div className="flex items-center gap-4 p-4 border rounded bg-muted/20">
                <div className="flex-1">
                  <p className="font-medium">{profile.resumeFileName}</p>
                  {profile.resumeUpdatedAt && (
                    <p className="text-sm text-muted-foreground pt-1">
                      Last updated: {new Date(profile.resumeUpdatedAt).toLocaleString()}
                    </p>
                  )}
                </div>
                <Button variant="outline" asChild>
                  <a href={getResumeDownloadUrl()} target="_blank" rel="noreferrer">
                    Download & Preview
                  </a>
                </Button>
              </div>
            ) : (
              <p className="text-muted-foreground">No resume uploaded yet.</p>
            )}
          </div>

          <form onSubmit={handleUpload} className="space-y-4 pt-4 border-t">
            <h3 className="font-semibold">Upload New Resume</h3>
            <p className="text-sm text-muted-foreground">Must be a PDF file under 10MB. Uploading will replace the existing resume.</p>
            
            <div className="flex gap-4 items-end">
              <div className="flex-1 space-y-2">
                <Label htmlFor="resume">Select PDF</Label>
                <Input id="resume" type="file" accept="application/pdf" onChange={handleFileChange} required />
              </div>
              <Button type="submit" disabled={!file || uploadMutation.isPending}>
                {uploadMutation.isPending ? 'Uploading...' : 'Upload & Replace'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Change Password</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleChangePassword} className="space-y-4 max-w-md">
            <div className="space-y-2">
              <Label htmlFor="currentPassword">Current Password</Label>
              <Input id="currentPassword" type="password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="newPassword">New Password</Label>
              <Input id="newPassword" type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} required />
            </div>
            <Button type="submit" disabled={changePasswordMutation.isPending}>
              {changePasswordMutation.isPending ? 'Updating...' : 'Update Password'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
